import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { notifyAdmins } from "@/lib/messaging/notifications";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { issueNumber } from "@/lib/shared/numbering";
import { requireUser } from "@/lib/shared/require-user";
import { readBodyText } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

export async function GET(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const conversationId = searchParams.get("conversationId");
        const userId = auth.user.id;

        // R3 (B2-14): bounded, newest first. Legacy callers keep
        // the bare array capped at the shared legacy limit.
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const where = {
            OR: [{ senderId: userId }, { receiverId: userId }],
            ...(conversationId ? { conversationId } : {}),
        };
        const [messages, total] = await Promise.all([
            prisma.message.findMany({
                where,
                orderBy: { createdAt: "desc" },
                include: {
                    sender: { select: { id: true, name: true, role: true } },
                    receiver: { select: { id: true, name: true, role: true } },
                    conversation: true,
                },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.message.count({ where }),
        ]);
        return listResponse(messages, total, pagination.params);
    } catch (error: any) {
        console.error("Fetch messages error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const limited = rateLimitGuard(
            req,
            "message-send",
            RATE_LIMITS.message.limit,
            RATE_LIMITS.message.windowMs,
            auth.user.id
        );
        if (limited) return limited;
        const raw = await readBodyText(req);
        if (!raw.ok) return raw.response;
        let body: any = null;
        try {
            body = JSON.parse(raw.text);
        } catch {
            body = null;
        }
        const content =
            typeof body?.content === "string" ? body.content.trim() : "";
        if (!content || content.length > 10000) {
            return NextResponse.json(
                { error: "Message is required and must be 10000 characters or less" },
                { status: 400 }
            );
        }
        // R1 (A2-02): a named conversation is the thread the
        // reply lands in. Before this fix the id was only
        // validated, then the newest OPEN ticket was used, so a
        // reply inside an older ticket silently moved threads.
        // Replying into a named closed ticket is blocked,
        // consistent with the admin side (B-20). Without a
        // conversation id the newest open ticket is reused, or
        // a new one opens, which is the honest reopen path.
        let namedConversation = null;
        if (typeof body?.conversationId === "string" && body.conversationId) {
            namedConversation = await prisma.conversation.findUnique({
                where: { id: body.conversationId },
            });
            if (!namedConversation || namedConversation.userId !== auth.user.id) {
                return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
            }
            if (namedConversation.status === "CLOSED") {
                return NextResponse.json(
                    { error: "This conversation is CLOSED and cannot be answered. Start a new message to open a new ticket." },
                    { status: 409 }
                );
            }
        } else if (body?.conversationId !== undefined && body?.conversationId !== null && body?.conversationId !== "") {
            return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
        }

        const userId = auth.user.id;

        // Use the named ticket, else find or create an active one
        let conversation = namedConversation ?? await prisma.conversation.findFirst({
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
            const { pusherServer } = require("@/lib/messaging/pusher-server");
            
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
