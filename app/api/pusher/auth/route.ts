import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { pusherServer } from "@/lib/messaging/pusher-server";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * Pusher private-channel authorization (risk R-07).
 * - private-user-{userId}: the session user only.
 * - private-conversation-{id}: the conversation owner or an ADMIN.
 * - private-admin-messages: ADMIN only.
 * Everything else is denied.
 */
export async function POST(req: Request) {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id as string | undefined;
    const role = (session?.user as any)?.role as string | undefined;
    if (!session || !userId) {
        return new NextResponse("Unauthorized", { status: 401 });
    }
    const limited = rateLimitGuard(
        req,
        "pusher-auth",
        RATE_LIMITS.pusherAuth.limit,
        RATE_LIMITS.pusherAuth.windowMs,
        userId
    );
    if (limited) return limited;
    if (!pusherServer) {
        return new NextResponse("Realtime not configured", { status: 503 });
    }

    const form = await req.formData();
    const socketId = form.get("socket_id");
    const channelName = form.get("channel_name");
    if (typeof socketId !== "string" || typeof channelName !== "string") {
        return new NextResponse("Bad request", { status: 400 });
    }

    let allowed = false;
    if (channelName === "private-admin-messages") {
        allowed = role === "ADMIN";
    } else if (channelName.startsWith("private-user-")) {
        allowed = channelName === `private-user-${userId}`;
    } else if (channelName.startsWith("private-conversation-")) {
        if (role === "ADMIN") {
            allowed = true;
        } else {
            const conversationId = channelName.slice(
                "private-conversation-".length
            );
            const conversation = await prisma.conversation.findUnique({
                where: { id: conversationId },
                select: { userId: true },
            });
            allowed = conversation?.userId === userId;
        }
    }

    if (!allowed) {
        return new NextResponse("Forbidden", { status: 403 });
    }

    const auth = pusherServer.authorizeChannel(socketId, channelName);
    return NextResponse.json(auth);
}
