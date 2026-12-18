import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { pusherServer } from "@/lib/messaging/pusher-server";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { parsePagination, listResponse } from "@/lib/shared/pagination";
import { parseBody, requiredString, z } from "@/lib/shared/validation";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id: conversationId } = await params;
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const where = { conversationId: conversationId };
        const [messages, total] = await Promise.all([
            prisma.message.findMany({
                where,
                orderBy: { createdAt: 'asc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.message.count({ where }),
        ]);
        return listResponse(messages, total, pagination.params);
    } catch (error: any) {
        console.error("Admin route error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(
            req,
            z.object({
                content: requiredString(10000, "Message"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const content = parsed.data.content;

        const { id: conversationId } = await params;
        const adminId = auth.user.id;

        // Verify conversation exists
        const conversation = await prisma.conversation.findUnique({
            where: { id: conversationId }
        });

        if (!conversation) {
            return new NextResponse("Conversation not found", { status: 404 });
        }
        if (conversation.status === "CLOSED") {
            return NextResponse.json(
                { error: "This conversation is CLOSED and cannot be answered. The customer can open a new ticket." },
                { status: 409 }
            );
        }

        const message = await prisma.message.create({
            data: {
                content,
                senderId: adminId,
                receiverId: conversation.userId,
                conversationId: conversationId
            },
            include: {
                sender: { select: { id: true, name: true, role: true } },
                receiver: { select: { id: true, name: true, role: true } },
                conversation: true,
            },
        });

        // Update conversation's updatedAt
        await prisma.conversation.update({
            where: { id: conversationId },
            data: { updatedAt: new Date() }
        });

        // Trigger real-time via Pusher
        try {
            await pusherServer?.trigger(`private-conversation-${conversationId}`, "new-message", message);
            // Also notify the user specifically
            await pusherServer?.trigger(`private-user-${conversation.userId}`, "new-message", message);
        } catch (pusherError) {
            console.warn("Pusher notification failed, but message was saved:", pusherError);
        }

        await logBusinessActivity(sessionUser(session), {
            action: "ADMIN_MESSAGE_REPLY",
            summary: `Admin reply in ticket ${conversation.ticketId || conversationId}`,
            resourceType: "Message",
            resourceId: message.id,
            metadata: { conversationId },
            req,
        });

        return NextResponse.json(message);
    } catch (error: any) {
        console.error("Admin route error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
