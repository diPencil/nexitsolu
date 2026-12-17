import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth/auth";
import { pusherServer } from "@/lib/messaging/pusher";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id: conversationId } = await params;
        const session = await getServerSession(authOptions);
        if (!session || (session.user as any).role !== "ADMIN") {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const messages = await prisma.message.findMany({
            where: {
                conversationId: conversationId
            },
            orderBy: { createdAt: 'asc' }
        });

        return NextResponse.json(messages);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || (session.user as any).role !== "ADMIN") {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        let body: unknown;
        try {
            body = await req.json();
        } catch {
            return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
        }
        const content =
            typeof (body as { content?: unknown })?.content === "string"
                ? (body as { content: string }).content.trim()
                : "";
        if (!content) {
            return NextResponse.json({ error: "Message cannot be empty" }, { status: 400 });
        }

        const { id: conversationId } = await params;
        const adminId = (session.user as any).id;

        // Verify conversation exists
        const conversation = await prisma.conversation.findUnique({
            where: { id: conversationId }
        });

        if (!conversation) {
            return new NextResponse("Conversation not found", { status: 404 });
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
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
