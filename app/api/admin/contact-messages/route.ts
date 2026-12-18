import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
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
            const parsedStatus = parseStatus("contactMessage" as StatusEntity, statusParam);
            if (!parsedStatus) return jsonError("Invalid status filter. Use UNREAD, READ, or REPLIED.", 400);
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? { OR: [
                      { name: { contains: search } },
                      { email: { contains: search } },
                      { subject: { contains: search } },
                      { message: { contains: search } },
                  ] }
                : {}),
        };
        const [messages, total, statusCounts] = await Promise.all([
            prisma.contactMessage.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.contactMessage.count({ where }),
            prisma.contactMessage.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) { countsByStatus[row.status] = row._count._all; allCount += row._count._all; }
        return listResponse(messages, total, pagination.params, { countsByStatus, allCount });
    } catch (error) {
        console.error("Error fetching contact messages:", error);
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
                id: requiredString(100, "Contact message id"),
                status: optionalString(50, "Status"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const id = parsed.data.id;
        const status = parseStatus("contactMessage" as StatusEntity, parsed.data.status);
        if (!status) return jsonError("Invalid status", 400);
        const existing = await prisma.contactMessage.findUnique({ where: { id }, select: { status: true } });
        if (!existing) return jsonError("Contact message not found", 404);
        if (!canTransition("contactMessage" as StatusEntity, existing.status, status)) {
            return jsonError(transitionError("contactMessage" as StatusEntity, existing.status, status), 409);
        }
        const updated = existing.status === status
            ? await prisma.contactMessage.findUnique({ where: { id } })
            : await prisma.contactMessage.update({ where: { id }, data: { status } });
        if (existing.status !== status) {
            await logBusinessActivity(sessionUser(session), {
                action: "CONTACT_MESSAGE_STATUS",
                summary: `Contact message ${id} ${existing.status} to ${status}`,
                resourceType: "ContactMessage",
                resourceId: id,
                req,
            });
        }
        return NextResponse.json(updated);
    } catch (error) {
        console.error("Error updating contact message:", error);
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

        const existing = await prisma.contactMessage.findUnique({
            where: { id },
            select: { status: true },
        });
        if (!existing) return jsonError("Contact message not found", 404);
        if (existing.status === "REPLIED") {
            return jsonError(
                "This message was already replied to and is kept as history. It cannot be deleted.",
                409
            );
        }
        await prisma.contactMessage.delete({
            where: { id }
        });
        await logBusinessActivity(sessionUser(session), {
            action: "CONTACT_MESSAGE_DELETE",
            summary: `Deleted contact message ${id} (${existing.status})`,
            resourceType: "ContactMessage",
            resourceId: id,
            req,
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting contact message:", error);
        return new NextResponse("Internal server error", { status: 500 });
    }
}
