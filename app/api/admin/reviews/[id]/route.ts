import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { jsonError, prismaErrorCode } from "@/lib/shared/admin-api";
import { canTransition, parseStatus, transitionError, type StatusEntity } from "@/lib/shared/status-transitions";
import { requireAdmin } from "@/lib/shared/require-admin";
import { nullableString, optionalNumber, optionalString, parseBody, z } from "@/lib/shared/validation";
import { logBusinessActivity, sessionUser } from "@/lib/activity/log-business-activity";


export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(
            req,
            z.object({
                status: optionalString(50, "Status"),
                reply: nullableString(10000, "Reply"),
                // Accepted only so the rewrite guard below can
                // reject them; customer words are never stored here.
                comment: z.unknown().optional(),
                rating: z.unknown().optional(),
            })
        );
        if (!parsed.ok) return parsed.response;
        const { status: rawStatus, reply, comment, rating } = parsed.data;
        const existing = await prisma.review.findUnique({ where: { id }, select: { status: true, comment: true, rating: true, reply: true } });
        if (!existing) return jsonError("Review not found", 404);
        const updateData: Record<string, unknown> = {};
        if (rawStatus !== undefined && rawStatus !== "") {
            const status = parseStatus("review", rawStatus);
            if (!status) return jsonError("Invalid review status. Use PENDING, APPROVED, HIDDEN, or TRASHED.", 400);
            if (!canTransition("review", existing.status, status)) {
                return jsonError(transitionError("review", existing.status, status), 409);
            }
            updateData.status = status;
        }
        // Phase 2 (A-42): customer words are never rewritten by an
        // admin. Approve, hide, trash, or reply instead.
        if (comment !== undefined && comment !== existing.comment) {
            return jsonError(
                "Review text cannot be edited by an admin. Approve, hide, or reply to the review instead.",
                409
            );
        }
        if (rating !== undefined && Number(rating) !== existing.rating) {
            return jsonError(
                "Review rating cannot be changed by an admin. Approve, hide, or reply to the review instead.",
                409
            );
        }
        const review = await prisma.$transaction(async (tx) => {
            if (reply !== undefined && typeof reply === "string" && reply.trim() !== "") {
                const text = reply.trim();
                updateData.reply = text;
                // Retry-safe: the same reply sent again does not
                // duplicate the thread message (C-23).
                const duplicate = await tx.reviewMessage.findFirst({
                    where: { reviewId: id, role: "ADMIN", content: text },
                    select: { id: true },
                });
                if (!duplicate) {
                    await tx.reviewMessage.create({
                        data: { reviewId: id, userId: (session.user as any).id, content: text, role: "ADMIN" },
                    });
                }
            }
            return tx.review.update({
                where: { id },
                data: updateData as any,
                include: { messages: { orderBy: { createdAt: "asc" } } },
            });
        });
        await logBusinessActivity(sessionUser(session), {
            action: "REVIEW_MODERATE",
            summary: `Review ${id} moderated${updateData.status ? ` to ${String(updateData.status)}` : ""}${reply ? " with a reply" : ""}`,
            resourceType: "Review",
            resourceId: id,
            req,
        });
        return NextResponse.json(review);
    } catch (error) {
        console.error("[ADMIN_REVIEW_PATCH]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

export async function DELETE(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const existing = await prisma.review.findUnique({
            where: { id },
            select: { status: true },
        });
        if (!existing) return jsonError("Review not found", 404);
        if (existing.status !== "TRASHED") {
            return jsonError(
                "Only a trashed review can be deleted permanently. Hide or trash it first so moderation history is kept.",
                409
            );
        }
        const review = await prisma.review.delete({
            where: {
                id,
            }
        });
        await logBusinessActivity(sessionUser(session), {
            action: "REVIEW_DELETE",
            summary: `Deleted trashed review ${id}`,
            resourceType: "Review",
            resourceId: id,
            req,
        });
        return NextResponse.json(review);
    } catch (error) {
        console.error("[ADMIN_REVIEW_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
