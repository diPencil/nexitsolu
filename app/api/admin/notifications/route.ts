import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { isRecord, jsonError } from "@/lib/shared/admin-api";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { optionalString, z } from "@/lib/shared/validation";

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const { search } = pagination.params;
        const where = {
            userId: auth.user.id,
            ...(search
                ? { OR: [
                      { title: { contains: search } },
                      { message: { contains: search } },
                  ] }
                : {}),
        };
        // Bounded read (C-22): legacy callers (the bell) keep the
        // latest 50; paginated callers get the envelope and total.
        const take = pagination.params.paginated ? pagination.params.take : 50;
        const [notifications, total] = await Promise.all([
            prisma.notification.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: pagination.params.paginated ? pagination.params.skip : 0,
                take,
            }),
            prisma.notification.count({ where }),
        ]);
        return listResponse(notifications, total, pagination.params);
    } catch (error) {
        console.error("GET notifications error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const ownUserId = auth.user.id;
        if (!ownUserId) return jsonError("Unauthorized", 401);

        // No body is fine for "Mark all as read", but a malformed
        // body is a 400: it must never fall through to mark-all.
        let data: unknown = {};
        const rawBody = await req.text();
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
        const parsedBody = z
            .object({ id: optionalString(100, "Notification id") })
            .safeParse(data);
        if (!parsedBody.success) {
            return jsonError("Invalid notification id", 400);
        }
        const id = parsedBody.data.id ?? null;

        if (id) {
            // Phase 0 guard (B-23): only your own notifications can be
            // marked read. Another user's notification is a 404, the
            // same answer as a missing one.
            const updated = await prisma.notification.updateMany({
                where: { id, userId: ownUserId },
                data: { read: true }
            });
            if (updated.count === 0) {
                return jsonError("Notification not found", 404);
            }
        } else {
            // Mark all as read for the current admin only.
            await prisma.notification.updateMany({
                where: { userId: ownUserId },
                data: { read: true }
            });
        }

        return new NextResponse("Success", { status: 200 });
    } catch (error) {
        console.error("PATCH notifications error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
