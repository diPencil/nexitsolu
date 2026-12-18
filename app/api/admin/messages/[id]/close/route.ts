import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { pusherServer } from "@/lib/messaging/pusher-server";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { nullableString, z } from "@/lib/shared/validation";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        // An empty body is fine (close without a reason); a
        // malformed body or a non-string reason is a 400.
        let reason: string | null = null;
        const rawBody = await req.text();
        if (rawBody.trim() !== "") {
            let value: unknown;
            try {
                value = JSON.parse(rawBody);
            } catch {
                return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
            }
            const parsed = z
                .object({ reason: nullableString(1000, "Reason") })
                .safeParse(value);
            if (!parsed.success) {
                return NextResponse.json(
                    { error: "Reason must be a string", fields: { reason: ["Reason must be a string"] } },
                    { status: 400 }
                );
            }
            reason = parsed.data.reason ?? null;
        }
        const { id: conversationId } = await params;
        const existing = await prisma.conversation.findUnique({
            where: { id: conversationId },
        });
        if (!existing) {
            return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
        }
        // Closing is terminal and idempotent: a repeat returns the
        // already closed ticket without moving closedAt or re-notifying.
        if (existing.status === "CLOSED") {
            return NextResponse.json(existing);
        }
        const closedAt = new Date();
        const updatedConversation = await prisma.conversation.update({
            where: { id: conversationId },
            data: {
                status: "CLOSED",
                closedReason: reason,
                closedAt,
                updatedAt: closedAt,
            },
        });

        // Send notifications
        try {
            await pusherServer?.trigger(`private-conversation-${conversationId}`, "conversation-closed", {
                id: conversationId,
                reason,
                closedAt: updatedConversation.closedAt
            });

            // Also trigger on the user's personal channel
            await pusherServer?.trigger(`private-user-${updatedConversation.userId}`, "conversation-closed", {
                id: conversationId,
                reason,
                closedAt: updatedConversation.closedAt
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
        console.error("Admin route error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
