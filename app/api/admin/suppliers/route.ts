import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import {
    jsonError,
    prismaErrorCode,
    referenceConflict,
} from "@/lib/shared/admin-api";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { emailField, nullableString, parseBody, requiredString, z } from "@/lib/shared/validation";

const supplierCreateSchema = z.object({
    name: requiredString(200, "Name"),
    contact: nullableString(200, "Contact"),
    email: z.union([emailField, z.literal(""), z.null(), z.undefined()]).transform((v) => (v === "" || v === null ? undefined : v)),
    phone: nullableString(60, "Phone"),
    address: nullableString(500, "Address"),
});
const supplierUpdateSchema = z.object({
    id: requiredString(100, "Supplier id"),
    name: requiredString(200, "Name").optional(),
    contact: nullableString(200, "Contact"),
    email: z
        .union([emailField, z.literal(""), z.null(), z.undefined()])
        .transform((v) => (v === "" ? null : v)),
    phone: nullableString(60, "Phone"),
    address: nullableString(500, "Address"),
});

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const { search } = pagination.params;
        const where = search
            ? {
                  OR: [
                      { name: { contains: search } },
                      { contact: { contains: search } },
                      { email: { contains: search } },
                      { phone: { contains: search } },
                  ],
              }
            : {};
        const [suppliers, total] = await Promise.all([
            prisma.supplier.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.supplier.count({ where }),
        ]);
        return listResponse(suppliers, total, pagination.params);
    } catch (e: unknown) {
        console.error("GET suppliers error:", e);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(req, supplierCreateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const name = body.name;
        const supplier = await prisma.supplier.create({
            data: {
                name,
                contact: body.contact ?? null,
                email: body.email ?? null,
                phone: body.phone ?? null,
                address: body.address ?? null,
            },
        });
        const actor = sessionUser(session);
        await logBusinessActivity(actor, {
            action: "SUPPLIER_CREATE",
            summary: `Added supplier: ${supplier.name}`,
            resourceType: "Supplier",
            resourceId: supplier.id,
            req,
        });
        return NextResponse.json(supplier);
    } catch (e: unknown) {
        const code = prismaErrorCode(e);
        if (code === "P2025") return jsonError("Supplier not found", 404);
        if (code === "P2003") {
            return jsonError(
                "Cannot delete this supplier because new purchases now reference it.",
                409
            );
        }
        console.error("Supplier route error:", e);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PUT(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(req, supplierUpdateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const id = body.id;
        const optionalField = (
            field: "contact" | "email" | "phone" | "address"
        ): string | null | undefined => body[field];
        const existing = await prisma.supplier.findUnique({
            where: { id },
            select: { id: true },
        });
        if (!existing) return jsonError("Supplier not found", 404);
        const supplier = await prisma.supplier.update({
            where: { id },
            data: {
                name: body.name,
                contact: optionalField("contact"),
                email: optionalField("email"),
                phone: optionalField("phone"),
                address: optionalField("address"),
            },
        });
        const actor = sessionUser(session);
        await logBusinessActivity(actor, {
            action: "SUPPLIER_UPDATE",
            summary: `Updated supplier: ${supplier.name}`,
            resourceType: "Supplier",
            resourceId: supplier.id,
            req,
        });
        return NextResponse.json(supplier);
    } catch (e: unknown) {
        const code = prismaErrorCode(e);
        if (code === "P2025") return jsonError("Supplier not found", 404);
        if (code === "P2003") {
            return jsonError(
                "Cannot delete this supplier because new purchases now reference it.",
                409
            );
        }
        console.error("Supplier route error:", e);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const id = new URL(req.url).searchParams.get("id");
        if (!id) {
            return jsonError("Missing id", 400);
        }
        const existing = await prisma.supplier.findUnique({ where: { id } });
        if (!existing) return jsonError("Supplier not found", 404);
        // Phase 0 guard (C-01): purchases reference the supplier, so a
        // delete would fail on the foreign key or erase payable history.
        // Suppliers have no active flag, so the record stays for history.
        const purchases = await prisma.purchase.count({
            where: { supplierId: id },
        });
        if (purchases > 0) {
            return referenceConflict(
                "delete this supplier",
                [{ one: "purchase", many: "purchases", count: purchases }],
                "Keep this supplier so purchase history stays intact."
            );
        }
        await prisma.supplier.delete({ where: { id } });
        const actor = sessionUser(session);
        await logBusinessActivity(actor, {
            action: "SUPPLIER_DELETE",
            summary: `Deleted supplier: ${existing.name}`,
            resourceType: "Supplier",
            resourceId: id,
            req,
        });
        return new NextResponse("Deleted", { status: 200 });
    } catch (e: unknown) {
        const code = prismaErrorCode(e);
        if (code === "P2025") return jsonError("Supplier not found", 404);
        if (code === "P2003") {
            return jsonError(
                "Cannot delete this supplier because new purchases now reference it.",
                409
            );
        }
        console.error("Supplier route error:", e);
        return jsonError("Internal Server Error", 500);
    }
}
