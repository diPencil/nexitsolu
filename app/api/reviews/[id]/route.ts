import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const session = await getServerSession(authOptions);

        if (!session) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const userId = (session.user as any).id as string | undefined;
        if (!userId) {
            return new NextResponse("Unauthorized", { status: 401 });
        }
        const limited = rateLimitGuard(
            req,
            "review-reply",
            RATE_LIMITS.review.limit,
            RATE_LIMITS.review.windowMs,
            userId
        );
        if (limited) return limited;
        const parsed = await parseBody(
            req,
            z.object({ customerReply: requiredString(5000, "Reply") })
        );
        if (!parsed.ok) return parsed.response;
        const customerReply = parsed.data.customerReply;

        // Verify ownership
        const existingReview = await prisma.review.findUnique({
            where: { id }
        });

        if (!existingReview) {
            return new NextResponse("Review not found", { status: 404 });
        }

        if (existingReview.userId !== userId) {
            return new NextResponse("Forbidden", { status: 403 });
        }

        if (existingReview.status === "HIDDEN" || existingReview.status === "TRASHED") {
            return new NextResponse("This review is not visible and cannot be answered", { status: 409 });
        }
        if (!existingReview.reply) {
            return new NextResponse("No admin reply to respond to", { status: 400 });
        }

        if (existingReview.customerReply === customerReply) {
            const same = await prisma.review.findUnique({
                where: { id },
                include: { messages: { orderBy: { createdAt: 'asc' } } },
            });
            return NextResponse.json(same);
        }
        // R3 (B2-24): thread message and review update commit
        // together, never one without the other.
        const review = await prisma.$transaction(async (tx) => {
            await tx.reviewMessage.create({
                data: { reviewId: id, userId, content: customerReply, role: "CUSTOMER" },
            });
            return tx.review.update({
                where: { id },
                data: { customerReply, customerReplyAt: new Date() },
                include: { messages: { orderBy: { createdAt: "asc" }, take: 100 } },
            });
        });

        return NextResponse.json(review);
    } catch (error) {
        console.error("[REVIEW_PATCH]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
