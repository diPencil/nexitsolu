import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth/auth";
import { notifyAdmins } from "@/lib/messaging/notifications";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { issueNumber } from "@/lib/shared/numbering";

export async function GET(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const conversationId = searchParams.get("conversationId");
        const userId = (session.user as any).id;

        const messages = await prisma.message.findMany({
            where: {
                OR: [
                    { senderId: userId },
                    { receiverId: userId }
                ],
                ...(conversationId ? { conversationId } : {})
            },
            orderBy: { createdAt: "desc" },
            include: {
                sender: { select: { id: true, name: true, role: true } },
                receiver: { select: { id: true, name: true, role: true } },
                conversation: true
            }
        });

        return NextResponse.json(messages);
    } catch (error: any) {
        console.error("Fetch messages error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const body = await req.json().catch(() => null);
        const content =
            typeof body?.content === "string" ? body.content.trim() : "";
        if (!content || content.length > 10000) {
            return NextResponse.json(
                { error: "Message is required and must be 10000 characters or less" },
                { status: 400 }
            );
        }
        // Replying into a named closed ticket is blocked, consistent
        // with the admin side (B-20). Without a conversation id a
        // new ticket opens, which is the honest reopen path.
        if (typeof body?.conversationId === "string" && body.conversationId) {
            const named = await prisma.conversation.findUnique({
                where: { id: body.conversationId },
                select: { userId: true, status: true },
            });
            if (!named || named.userId !== (session.user as any).id) {
                return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
            }
            if (named.status === "CLOSED") {
                return NextResponse.json(
                    { error: "This conversation is CLOSED and cannot be answered. Start a new message to open a new ticket." },
                    { status: 409 }
                );
            }
        }

        const userId = (session.user as any).id;

        // Find or create an active conversation (OPEN ticket)
        let conversation = await prisma.conversation.findFirst({
            where: {
                userId,
                status: "OPEN"
            },
            orderBy: { createdAt: 'desc' }
        });

        if (!conversation) {
            // Phase 3 numbering (C-04): sequential server-issued
            // ticket number recorded in the activity log, so a
            // deleted ticket number is never reused. The unique
            // constraint is the backstop; collisions retry.
            let created = null;
            for (let attempt = 0; attempt < 10 && !created; attempt++) {
                try {
                    created = await prisma.$transaction(async (tx) => {
                        const ticketId = await issueNumber(tx, "ticket", {
                            id: userId,
                            role: (session.user as any).role,
                        });
                        return tx.conversation.create({
                            data: {
                                userId,
                                ticketId,
                                status: "OPEN",
                            },
                        });
                    });
                } catch (error: any) {
                    if (error?.code !== "P2002" || attempt === 9) throw error;
                }
            }
            if (!created) {
                return NextResponse.json(
                    { error: "Could not open a support ticket. Please try again." },
                    { status: 500 }
                );
            }
            conversation = created;
        }

        // Find an admin to receive the message
        const adminUser = await prisma.user.findFirst({
            where: { role: "ADMIN" }
        });

        if (!adminUser) {
            return new NextResponse("No admin found to receive message", { status: 500 });
        }

        const message = await prisma.message.create({
            data: {
                content,
                senderId: userId,
                receiverId: adminUser.id,
                conversationId: conversation.id
            },
            include: {
                sender: { select: { id: true, name: true, role: true } },
                receiver: { select: { id: true, name: true, role: true } },
                conversation: true
            }
        });

        // Trigger real-time via Pusher (optional/soft-fail)
        try {
            const { pusherServer } = require("@/lib/messaging/pusher");
            
            // Broadcast to the specific conversation channel
            await pusherServer?.trigger(`private-conversation-${conversation.id}`, "new-message", message);
            
            // Also notify the specific user
            await pusherServer?.trigger(`private-user-${userId}`, "new-message", message);
            
            // Notify ADMIN of new message/ticket
            await pusherServer?.trigger(`private-admin-messages`, "new-conversation", {
                ...message,
                conversation
            });
        } catch (pusherError) {
            console.warn("Pusher notification failed, but message was saved:", pusherError);
        }

        await notifyAdmins(
            "رسالة جديدة", "New Message",
            `رسالة جديدة من ${(session.user as any).name}`, `New message from ${(session.user as any).name}`,
            "MESSAGE"
        );

        const ticketLabel = conversation.ticketId || conversation.id;
        await logBusinessActivity(sessionUser(session), {
            action: "MESSAGE_SEND",
            summary: `Chat message (${ticketLabel})`,
            resourceType: "Message",
            resourceId: message.id,
            metadata: { conversationId: conversation.id },
            req,
        });

        return NextResponse.json(message);
    } catch (error: any) {
        console.error("Send message error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
