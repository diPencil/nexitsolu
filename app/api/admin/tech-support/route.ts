import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { jsonError } from "@/lib/shared/admin-api";
import { canTransition, parseStatus, transitionError, type StatusEntity } from "@/lib/shared/status-transitions";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { logBusinessActivity, sessionUser } from "@/lib/activity/log-business-activity";
import { optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";

const SUPPORT_TYPE_LABELS: Record<string, string[]> = {
    software: ["Software & Systems Support", "دعم البرمجيات والأنظمة"],
    infrastructure: ["Infrastructure & Networking Support", "البنية التحتية والشبكات"],
    hosting: ["Hosting & Servers Support", "استضافة السيرفرات"],
    security: ["Cybersecurity Support", "الأمن السيبراني"],
    managed_it: ["Managed IT Services", "خدمات إدارة تكنولوجيا المعلومات"],
    consulting: ["Strategic IT Consulting", "استشارات تكنولوجيا المعلومات الاستراتيجية"],
};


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
            const parsedStatus = parseStatus("techSupport" as StatusEntity, statusParam);
            if (!parsedStatus) return jsonError("Invalid status filter. Use PENDING, IN_PROGRESS, RESOLVED, or CLOSED.", 400);
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? { OR: [
                      { name: { contains: search } },
                      { email: { contains: search } },
                      { supportType: { contains: search } },
                      { message: { contains: search } },
                      { phone: { contains: search } },
                      { whatsapp: { contains: search } },
                      // Match the displayed support type labels, not only the raw key.
                      ...Object.entries(SUPPORT_TYPE_LABELS)
                          .filter(([, labels]) => labels.some((label) => label.toLowerCase().includes(search.toLowerCase())))
                          .map(([key]) => ({ supportType: key })),
                  ] }
                : {}),
        };
        const [requests, total, statusCounts] = await Promise.all([
            prisma.techSupportRequest.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.techSupportRequest.count({ where }),
            prisma.techSupportRequest.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) { countsByStatus[row.status] = row._count._all; allCount += row._count._all; }
        return listResponse(requests, total, pagination.params, { countsByStatus, allCount });
    } catch (error) {
        console.error("Error fetching tech support requests:", error);
        return new NextResponse("Internal server error", { status: 500 });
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
                id: requiredString(100, "Tech support request id"),
                status: optionalString(50, "Status"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const id = parsed.data.id;
        const status = parseStatus("techSupport" as StatusEntity, parsed.data.status);
        if (!status) return jsonError("Invalid status", 400);
        const existing = await prisma.techSupportRequest.findUnique({ where: { id }, select: { status: true } });
        if (!existing) return jsonError("Tech support request not found", 404);
        if (!canTransition("techSupport" as StatusEntity, existing.status, status)) {
            return jsonError(transitionError("techSupport" as StatusEntity, existing.status, status), 409);
        }
        const updated = existing.status === status
            ? await prisma.techSupportRequest.findUnique({ where: { id } })
            : await prisma.techSupportRequest.update({ where: { id }, data: { status } });
        if (existing.status !== status) {
            await logBusinessActivity(sessionUser(session), {
                action: "TECH_SUPPORT_STATUS",
                summary: `Tech support request ${id} ${existing.status} to ${status}`,
                resourceType: "TechSupportRequest",
                resourceId: id,
                req,
            });
        }
        return NextResponse.json(updated);
    } catch (error) {
        console.error("Error updating tech support request:", error);
        return new NextResponse("Internal server error", { status: 500 });
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const id = searchParams.get('id');

        if (!id) {
            return new NextResponse("Missing id", { status: 400 });
        }

        const existing = await prisma.techSupportRequest.findUnique({
            where: { id },
            select: { status: true },
        });
        if (!existing) return jsonError("Tech support request not found", 404);
        if (existing.status === "RESOLVED" || existing.status === "CLOSED") {
            return jsonError(
                `This request is ${existing.status} and is kept as support history. It cannot be deleted.`,
                409
            );
        }
        await prisma.techSupportRequest.delete({
            where: { id }
        });
        await logBusinessActivity(sessionUser(session), {
            action: "TECH_SUPPORT_DELETE",
            summary: `Deleted tech support request ${id} (${existing.status})`,
            resourceType: "TechSupportRequest",
            resourceId: id,
            req,
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting tech support request:", error);
        return new NextResponse("Internal server error", { status: 500 });
    }
}
