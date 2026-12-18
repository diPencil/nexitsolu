import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { jsonError } from "@/lib/shared/admin-api";
import { parseStatus } from "@/lib/shared/status-transitions";

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const statusParam = searchParams.get("status");
        let statusFilter: string | undefined;
        if (statusParam && statusParam !== "ALL") {
            const parsedStatus = parseStatus("review", statusParam);
            if (!parsedStatus) return jsonError("Invalid review status filter. Use PENDING, APPROVED, HIDDEN, or TRASHED.", 400);
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? { OR: [
                      { comment: { contains: search } },
                      { user: { name: { contains: search } } },
                      { user: { email: { contains: search } } },
                      { product: { name: { contains: search } } },
                  ] }
                : {}),
        };
        const [reviews, total, statusCounts] = await Promise.all([
            prisma.review.findMany({
                where,
                include: {
                    user: {
                        select: { name: true, username: true, email: true }
                    },
                    product: {
                        select: { name: true, nameAr: true, id: true }
                    },
                    messages: {
                        orderBy: { createdAt: 'asc' }
                    }
                },
                orderBy: {
                    createdAt: "desc"
                },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.review.count({ where }),
            prisma.review.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) { countsByStatus[row.status] = row._count._all; allCount += row._count._all; }
        return listResponse(reviews, total, pagination.params, { countsByStatus, allCount });
    } catch (error) {
        console.error("[ADMIN_REVIEWS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
