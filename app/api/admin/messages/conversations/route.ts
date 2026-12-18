import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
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
            const parsedStatus = parseStatus("conversation", statusParam);
            if (!parsedStatus) return jsonError("Invalid conversation status filter. Use OPEN or CLOSED.", 400);
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? { OR: [
                      { ticketId: { contains: search } },
                      { user: { name: { contains: search } } },
                      { user: { email: { contains: search } } },
                  ] }
                : {}),
        };
        const [convs, total] = await Promise.all([
            prisma.conversation.findMany({
                where,
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true
                        }
                    },
                    messages: {
                        orderBy: { createdAt: 'desc' },
                        take: 1
                    }
                },
                orderBy: { updatedAt: 'desc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.conversation.count({ where }),
        ]);

        const conversations = convs.map(c => ({
            id: c.id,
            ticketId: c.ticketId,
            userId: c.userId,
            name: c.user.name,
            email: c.user.email,
            status: c.status,
            closedReason: c.closedReason,
            lastMsg: c.messages[0]?.content || "No messages",
            time: c.messages[0] ? new Date(c.messages[0].createdAt).toLocaleTimeString() : new Date(c.createdAt).toLocaleTimeString(),
            updatedAt: c.updatedAt
        }));

        return listResponse(conversations, total, pagination.params);
    } catch (error: any) {
        console.error(error);
        console.error("Admin route error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
