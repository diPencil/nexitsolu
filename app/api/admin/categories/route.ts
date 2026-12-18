import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    cleanString,
    isRecord,
    jsonError,
    prismaErrorCode,
    readJsonValue,
    referenceConflict,
} from "@/lib/shared/admin-api";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { parseValue, requiredString, z } from "@/lib/shared/validation";

type CategoryInput = { name: string; nameAr: string; nameEn: string };

const categorySchema = z.object({
    name: requiredString(200, "Category slug"),
    nameAr: requiredString(200, "Arabic name"),
    nameEn: requiredString(200, "English name"),
});

function parseCategoryInput(value: unknown): CategoryInput | null {
    const parsed = parseValue(value, categorySchema);
    return parsed.ok ? parsed.data : null;
}

export async function GET(req: Request) {
    try {
        // R2 (B2-19): inline admin gate like every other admin
        // handler; middleware alone is not the contract.
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const { search } = pagination.params;
        const where = search
            ? { OR: [
                  { name: { contains: search } },
                  { nameAr: { contains: search } },
                  { nameEn: { contains: search } },
              ] }
            : {};
        const [categories, total] = await Promise.all([
            prisma.category.findMany({
                where,
                orderBy: { createdAt: 'asc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.category.count({ where }),
        ]);
        return listResponse(categories, total, pagination.params);
    } catch (error) {
        console.error("GET categories error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await readJsonValue(req);
        if (!parsed.ok) return parsed.response;

        // Seed-style bulk create: an array, or { items: [...] } /
        // { categories: [...] } / { seed: [...] }. Returns real
        // created and skipped counts; existing slugs are skipped,
        // never silently resurrected or overwritten.
        const bulkItems = Array.isArray(parsed.value)
            ? parsed.value
            : isRecord(parsed.value) &&
                (Array.isArray(parsed.value.items) ||
                    Array.isArray(parsed.value.categories) ||
                    Array.isArray(parsed.value.seed))
              ? ((parsed.value.items ?? parsed.value.categories ?? parsed.value.seed) as unknown[])
              : null;

        if (bulkItems) {
            let created = 0;
            let skipped = 0;
            const errors: string[] = [];
            for (const item of bulkItems) {
                const input = parseCategoryInput(item);
                if (!input) {
                    skipped += 1;
                    errors.push("Skipped an entry with missing name, nameAr, or nameEn");
                    continue;
                }
                const existing = await prisma.category.findUnique({
                    where: { name: input.name },
                    select: { id: true },
                });
                if (existing) {
                    skipped += 1;
                    continue;
                }
                try {
                    await prisma.category.create({ data: input });
                    created += 1;
                } catch (error) {
                    if (prismaErrorCode(error) === "P2002") {
                        skipped += 1;
                    } else {
                        throw error;
                    }
                }
            }
            await logBusinessActivity(sessionUser(session), {
                action: "CATEGORY_SEED",
                summary: `Category seed: ${created} created, ${skipped} skipped`,
                resourceType: "Category",
                req,
            });
            return NextResponse.json({ created, skipped, errors });
        }

        const inputResult = parseValue(parsed.value, categorySchema);
        if (!inputResult.ok) return inputResult.response;
        const input = inputResult.data;
        const existing = await prisma.category.findUnique({
            where: { name: input.name },
            select: { id: true },
        });
        if (existing) {
            return jsonError("Category slug already exists", 409);
        }
        const category = await prisma.category.create({ data: input });
        await logBusinessActivity(sessionUser(session), {
            action: "CATEGORY_CREATE",
            summary: `Created category ${category.name}`,
            resourceType: "Category",
            resourceId: category.id,
            req,
        });
        return NextResponse.json(category);
    } catch (error) {
        if (prismaErrorCode(error) === "P2002") {
            return jsonError("Category slug already exists", 409);
        }
        console.error("POST category error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PUT(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await readJsonValue(req);
        if (!parsed.ok) return parsed.response;
        if (!isRecord(parsed.value)) {
            return jsonError("Request body must be a JSON object", 400);
        }
        const body = parsed.value;
        const id = cleanString(body.id);
        if (!id) return jsonError("Missing id", 400);

        const existing = await prisma.category.findUnique({ where: { id } });
        if (!existing) return jsonError("Category not found", 404);

        const updateResult = parseValue(
            body,
            z.object({
                id: requiredString(100, "Category id"),
                name: requiredString(200, "Category slug").optional(),
                nameAr: requiredString(200, "Arabic name").optional(),
                nameEn: requiredString(200, "English name").optional(),
            })
        );
        if (!updateResult.ok) return updateResult.response;
        const data: Partial<CategoryInput> = {};
        if (updateResult.data.name !== undefined) data.name = updateResult.data.name;
        if (updateResult.data.nameAr !== undefined) data.nameAr = updateResult.data.nameAr;
        if (updateResult.data.nameEn !== undefined) data.nameEn = updateResult.data.nameEn;
        if (Object.keys(data).length === 0) {
            return jsonError("No updates provided", 400);
        }

        // Phase 0 guard (C-15): products reference the category by slug,
        // so renaming a used slug would orphan those products.
        if (data.name && data.name !== existing.name) {
            const products = await prisma.product.count({
                where: { category: existing.name },
            });
            if (products > 0) {
                return referenceConflict(
                    "rename this category slug",
                    [{ one: "product", many: "products", count: products }],
                    "Keep the current slug, or move those products to another category first."
                );
            }
        }

        const category = await prisma.category.update({
            where: { id },
            data,
        });
        await logBusinessActivity(sessionUser(session), {
            action: "CATEGORY_UPDATE",
            summary: `Updated category ${category.name}`,
            resourceType: "Category",
            resourceId: category.id,
            req,
        });
        return NextResponse.json(category);
    } catch (error) {
        const code = prismaErrorCode(error);
        if (code === "P2002") return jsonError("Category slug already exists", 409);
        if (code === "P2025") return jsonError("Category not found", 404);
        console.error("PUT category error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) return jsonError("Missing id", 400);

        const existing = await prisma.category.findUnique({ where: { id } });
        if (!existing) return jsonError("Category not found", 404);

        // Phase 0 guard (C-15): products store the category slug as a
        // plain string, so deleting a used category orphans them.
        const products = await prisma.product.count({
            where: { category: existing.name },
        });
        if (products > 0) {
            return referenceConflict(
                "delete this category",
                [{ one: "product", many: "products", count: products }],
                "Move those products to another category first."
            );
        }

        await prisma.category.delete({ where: { id } });

        await logBusinessActivity(sessionUser(session), {
            action: "CATEGORY_DELETE",
            summary: `Deleted category ${existing.name}`,
            resourceType: "Category",
            resourceId: id,
            req,
        });

        return new NextResponse("Category deleted", { status: 200 });
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Category not found", 404);
        console.error("DELETE category error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
