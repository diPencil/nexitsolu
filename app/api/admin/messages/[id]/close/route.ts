import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth/auth";
import { pusherServer } from "@/lib/messaging/pusher";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || (session.user as any).role !== "ADMIN") {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const { reason } = await req.json();
        const { id: conversationId } = await params;

        // Update conversation status
        const updatedConversation = await prisma.conversation.update({
            where: { id: conversationId },
            data: {
                status: "CLOSED",
                closedReason: reason,
                updatedAt: new Date()
            }
        });

        // Send notifications
        try {
            await pusherServer?.trigger(`private-conversation-${conversationId}`, "conversation-closed", {
                id: conversationId,
                reason,
                closedAt: new Date()
            });

            // Also trigger on the user's personal channel
            await pusherServer?.trigger(`private-user-${updatedConversation.userId}`, "conversation-closed", {
                id: conversationId,
                reason,
                closedAt: new Date()
            });
        } catch (pusherError) {
            console.warn("Pusher notification failed, but status was updated:", pusherError);
        }

        await logBusinessActivity(sessionUser(session), {
            action: "CONVERSATION_CLOSE",
            summary: `Closed ticket ${updatedConversation.ticketId || conversationId}`,
            resourceType: "Conversation",
            resourceId: conversationId,
            metadata: reason ? { reason: String(reason).slice(0, 200) } : undefined,
            req,
        });

        return NextResponse.json(updatedConversation);
    } catch (error: any) {
        console.error("Close conversation error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
