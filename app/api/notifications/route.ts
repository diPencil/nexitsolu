import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { cleanString, isRecord, jsonError } from "@/lib/shared/admin-api";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * Phase 2 (C-22): customer notifications were write-only. This is
 * the read path: a signed-in user sees and marks read only their
 * own notifications, bounded to the latest 50.
 */

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        const userId = (session?.user as any)?.id as string | undefined;
        if (!session || !userId) return jsonError("Unauthorized", 401);

        const notifications = await prisma.notification.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
            take: 50,
        });
        return NextResponse.json(notifications);
    } catch (error) {
        console.error("GET notifications error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PATCH(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        const userId = (session?.user as any)?.id as string | undefined;
        if (!session || !userId) return jsonError("Unauthorized", 401);

        const limited = rateLimitGuard(
            req,
            "notification-read",
            RATE_LIMITS.notificationRead.limit,
            RATE_LIMITS.notificationRead.windowMs,
            userId
        );
        if (limited) return limited;
        const declared = Number(req.headers.get("content-length") || "0");
        if (Number.isFinite(declared) && declared > 1024 * 1024) {
            return jsonError("Request body is too large", 413);
        }
        let data: unknown = {};
        const rawBody = await req.text();
        if (rawBody.length > 1024 * 1024) {
            return jsonError("Request body is too large", 413);
        }
        if (rawBody.trim() !== "") {
            try {
                data = JSON.parse(rawBody);
            } catch {
                return jsonError("Invalid JSON body", 400);
            }
        }
        if (!isRecord(data)) {
            return jsonError("Request body must be a JSON object", 400);
        }
        const id = data.id === undefined || data.id === null ? null : cleanString(data.id);
        if (data.id !== undefined && data.id !== null && data.id !== "" && !id) {
            return jsonError("Invalid notification id", 400);
        }

        if (id) {
            const updated = await prisma.notification.updateMany({
                where: { id, userId },
                data: { read: true },
            });
            if (updated.count === 0) return jsonError("Notification not found", 404);
        } else {
            await prisma.notification.updateMany({
                where: { userId },
                data: { read: true },
            });
        }
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("PATCH notifications error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
