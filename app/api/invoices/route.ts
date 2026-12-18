import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/shared/require-user";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

export async function GET(req: Request) {
    try {
        // R0 (B2-09): fail closed when the session has no id claim.
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const userId = auth.user.id;

        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        const where = { userId };
        const [invoices, total] = await Promise.all([
            prisma.invoice.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                include: {
                    order: { select: { id: true, total: true, status: true, orderNumber: true } }
                },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.invoice.count({ where }),
        ]);
        return listResponse(invoices, total, pagination.params);
    } catch (error: any) {
        console.error("Fetch invoices error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
