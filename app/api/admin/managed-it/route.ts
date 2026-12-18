import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { jsonError } from "@/lib/shared/admin-api";
import { canTransition, parseStatus, transitionError, type StatusEntity } from "@/lib/shared/status-transitions";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { logBusinessActivity, sessionUser } from "@/lib/activity/log-business-activity";
import { optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";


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
            const parsedStatus = parseStatus("managedIt", statusParam);
            if (!parsedStatus) return jsonError("Invalid status filter. Use PENDING, IN_REVIEW, ACCEPTED, or REJECTED.", 400);
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? { OR: [
                      { companyName: { contains: search } },
                      { contactName: { contains: search } },
                      { email: { contains: search } },
                      { industry: { contains: search } },
                  ] }
                : {}),
        };
        const [requests, total, statusCounts] = await Promise.all([
            prisma.managedITRequest.findMany({
                where,
                include: {
                    user: { select: { name: true, email: true, username: true } }
                },
                orderBy: { createdAt: 'desc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.managedITRequest.count({ where }),
            prisma.managedITRequest.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) { countsByStatus[row.status] = row._count._all; allCount += row._count._all; }
        return listResponse(requests, total, pagination.params, { countsByStatus, allCount });
    } catch (error: any) {
        console.error("GET managed-it error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(
            req,
            z.object({
                id: requiredString(100, "Managed IT request id"),
                status: optionalString(50, "Status"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const id = parsed.data.id;
        const status = parseStatus("managedIt", parsed.data.status);
        if (!status) return jsonError("Invalid status. Use PENDING, IN_REVIEW, ACCEPTED, or REJECTED.", 400);
        const existing = await prisma.managedITRequest.findUnique({ where: { id } });
        if (!existing) return jsonError("Managed IT request not found", 404);
        if (!canTransition("managedIt", existing.status, status)) {
            return jsonError(transitionError("managedIt", existing.status, status), 409);
        }
        if (existing.status === status) return NextResponse.json(existing);
        // Status and the customer notification commit together, once.
        const updated = await prisma.$transaction(async (tx) => {
            const changed = await tx.managedITRequest.updateMany({
                where: { id, status: existing.status },
                data: { status },
            });
            if (changed.count !== 1) throw new Error("STATUS_CONFLICT");
            const row = await tx.managedITRequest.findUnique({ where: { id } });
            if (row?.userId) {
                await tx.notification.create({
                    data: {
                        userId: row.userId,
                        title: "Managed IT Request Status",
                        message: `Your request for ${row.model} support is now ${status}.` + (status === "ACCEPTED" ? " Contact us to finalize the contract." : ""),
                        type: "SYSTEM",
                    },
                });
            }
            return row;
        });
        await logBusinessActivity(sessionUser(session), {
            action: "MANAGED_IT_STATUS",
            summary: `Managed IT request for ${existing.companyName} ${existing.status} to ${status}`,
            resourceType: "ManagedITRequest",
            resourceId: id,
            req,
        });
        return NextResponse.json(updated);
    } catch (error: any) {
        if (error instanceof Error && error.message === "STATUS_CONFLICT") {
            return jsonError("Status was just changed by someone else. Refresh and try again.", 409);
        }
        console.error("PATCH managed-it error:", error);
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

        if (!id) return new NextResponse("Missing ID", { status: 400 });

        const existing = await prisma.managedITRequest.findUnique({
            where: { id },
            select: { status: true },
        });
        if (!existing) return jsonError("Managed IT request not found", 404);
        if (existing.status === "ACCEPTED" || existing.status === "REJECTED") {
            return jsonError(
                `This request is ${existing.status} and is kept as contract history. It cannot be deleted.`,
                409
            );
        }
        await prisma.managedITRequest.delete({ where: { id } });
        await logBusinessActivity(sessionUser(session), {
            action: "MANAGED_IT_DELETE",
            summary: `Deleted managed IT request ${id} (${existing.status})`,
            resourceType: "ManagedITRequest",
            resourceId: id,
            req,
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error: any) {
        console.error("DELETE managed-it error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
