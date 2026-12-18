import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { nullableString, optionalDate, optionalNumber, parseBody, requiredString, z } from "@/lib/shared/validation";
import { jsonError, prismaErrorCode } from "@/lib/shared/admin-api";

const expenseCreateSchema = z.object({
    title: requiredString(300, "Title"),
    amount: optionalNumber("Amount"),
    spentAt: optionalDate("Date"),
    category: nullableString(200, "Category"),
    notes: nullableString(5000, "Notes"),
});
const expensePatchSchema = z.object({
    id: requiredString(100, "Expense id"),
    title: z
        .union([z.string().max(300), z.null(), z.undefined()])
        .transform((v) => (v === null ? "" : v?.trim())),
    amount: optionalNumber("Amount"),
    spentAt: z
        .union([z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined) return undefined;
            if (value === null || value.trim() === "") {
                ctx.addIssue({ code: "custom", message: "Invalid date" });
                return z.NEVER;
            }
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) {
                ctx.addIssue({ code: "custom", message: "Invalid date" });
                return z.NEVER;
            }
            return date;
        }),
    category: nullableString(200, "Category"),
    notes: nullableString(5000, "Notes"),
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
                      { title: { contains: search } },
                      { category: { contains: search } },
                      { notes: { contains: search } },
                  ],
              }
            : {};
        const [rows, total, totals] = await Promise.all([
            prisma.internalExpense.findMany({
                where,
                include: {
                    createdBy: { select: { name: true, email: true } },
                },
                orderBy: { spentAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.internalExpense.count({ where }),
            prisma.internalExpense.aggregate({ _sum: { amount: true } }),
        ]);
        return listResponse(rows, total, pagination.params, {
            totalAmount: Math.round((totals._sum.amount ?? 0) * 100) / 100,
            allCount: await prisma.internalExpense.count(),
        });
    } catch (error: unknown) {
        const message =
            "Internal Server Error";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(req, expenseCreateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const title = body.title;
        const amount = body.amount;
        if (amount === undefined || amount <= 0) {
            return NextResponse.json(
                { error: "Title and positive amount required" },
                { status: 400 }
            );
        }
        const spentAt = body.spentAt ?? new Date();

        const row = await prisma.internalExpense.create({
            data: {
                title,
                amount,
                spentAt,
                category: body.category ?? null,
                notes: body.notes ?? null,
                createdById: auth.user.id ?? null,
            },
            include: {
                createdBy: { select: { name: true, email: true } },
            },
        });

        await logBusinessActivity(sessionUser(session), {
            action: "INTERNAL_EXPENSE_CREATE",
            summary: `Internal expense: ${title}, ${amount} EGP`,
            resourceType: "InternalExpense",
            resourceId: row.id,
            req,
        });

        return NextResponse.json(row);
    } catch (error: unknown) {
        const message =
            "Internal Server Error";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(req, expensePatchSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const id = body.id;
        const data: Record<string, unknown> = {};
        if (body.title !== undefined) {
            if (!body.title) {
                return NextResponse.json(
                    { error: "Title cannot be empty" },
                    { status: 400 }
                );
            }
            data.title = body.title;
        }
        if (body.amount !== undefined) {
            if (body.amount <= 0) {
                return NextResponse.json(
                    { error: "Invalid amount" },
                    { status: 400 }
                );
            }
            data.amount = body.amount;
        }
        if (body.spentAt !== undefined) data.spentAt = body.spentAt;
        if (body.category !== undefined) data.category = body.category;
        if (body.notes !== undefined) data.notes = body.notes;

        const row = await prisma.internalExpense.update({
            where: { id },
            data: data as any,
            include: {
                createdBy: { select: { name: true, email: true } },
            },
        });

        await logBusinessActivity(sessionUser(session), {
            action: "INTERNAL_EXPENSE_UPDATE",
            summary: `Updated internal expense ${row.title}`,
            resourceType: "InternalExpense",
            resourceId: row.id,
            req,
        });

        return NextResponse.json(row);
    } catch (error: unknown) {
        if (prismaErrorCode(error) === "P2025") {
            return jsonError("Internal expense not found", 404);
        }
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) {
            return NextResponse.json({ error: "Missing id" }, { status: 400 });
        }

        const existing = await prisma.internalExpense.findUnique({
            where: { id },
            select: { title: true, amount: true },
        });
        if (!existing) return jsonError("Internal expense not found", 404);
        await prisma.internalExpense.delete({ where: { id } });

        await logBusinessActivity(sessionUser(session), {
            action: "INTERNAL_EXPENSE_DELETE",
            summary: existing
                ? `Deleted internal expense: ${existing.title} (${existing.amount} EGP)`
                : `Deleted internal expense ${id}`,
            resourceType: "InternalExpense",
            resourceId: id,
            req,
        });

        return new NextResponse(null, { status: 204 });
    } catch (error: unknown) {
        const message =
            "Internal Server Error";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
