import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { withEffectiveStatus } from "@/lib/subscriptions/subscription-expiry";
import { requireUser } from "@/lib/shared/require-user";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

export async function GET(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;

        // Phase 2: return the full history with the effective
        // status, so an expired plan shows EXPIRED instead of
        // looking active or silently disappearing. Access checks
        // must use effectiveStatus, never the stored status alone.
        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        const where = { userId: auth.user.id };
        const [subscriptions, total] = await Promise.all([
            prisma.subscription.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.subscription.count({ where }),
        ]);
        return listResponse(
            (subscriptions || []).map((sub) => withEffectiveStatus(sub)),
            total,
            pagination.params
        );
    } catch (error) {
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
