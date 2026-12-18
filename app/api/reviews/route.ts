import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const productId = searchParams.get("productId");

        if (!productId) {
            return new NextResponse("Product ID required", { status: 400 });
        }

        // Phase 2 (C-23): unmoderated reviews are not public. A
        // signed-in customer also sees their own pending review;
        // nobody else does.
        const session = await getServerSession(authOptions);
        const ownId = (session?.user as any)?.id as string | undefined;
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const where = {
            productId,
            OR: [
                { status: "APPROVED" },
                ...(ownId ? [{ status: "PENDING", userId: ownId }] : []),
            ],
        };
        const [reviews, total] = await Promise.all([
            prisma.review.findMany({
                where,
                include: {
                    user: { select: { name: true, username: true, id: true } },
                    messages: { orderBy: { createdAt: "asc" }, take: 100 },
                },
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.review.count({ where }),
        ]);

        // R3 (B2-24): verified-purchase badge from real order
        // data. A reviewer is verified when a DELIVERED order of
        // theirs contains this product. One batched query for
        // the page, never a claim the data cannot support.
        const reviewerIds = [...new Set(reviews.map((review) => review.userId))];
        const deliveredLines = reviewerIds.length
            ? await prisma.orderItem.findMany({
                  where: {
                      productId,
                      order: { userId: { in: reviewerIds }, status: "DELIVERED" },
                  },
                  select: { order: { select: { userId: true } } },
              })
            : [];
        const verifiedUserIds = new Set(deliveredLines.map((line) => line.order.userId));
        return listResponse(
            reviews.map((review) => ({
                ...review,
                verifiedPurchase: verifiedUserIds.has(review.userId),
            })),
            total,
            pagination.params
        );
    } catch (error) {
        console.error("[REVIEWS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        // R2 (B2-12, B2-13): per-account limit and zod schema, so
        // a malformed body or a non-string productId is a 400
        // instead of a 500 or a nonsense lookup.
        const userId = (session.user as any).id as string | undefined;
        if (!userId) {
            return new NextResponse("Unauthorized", { status: 401 });
        }
        const limited = rateLimitGuard(
            req,
            "review-create",
            RATE_LIMITS.review.limit,
            RATE_LIMITS.review.windowMs,
            userId
        );
        if (limited) return limited;
        const parsed = await parseBody(
            req,
            z.object({
                productId: requiredString(100, "Product"),
                rating: z
                    .union([z.number(), z.string()])
                    .transform((value) => Number(value))
                    .refine(
                        (value) =>
                            Number.isInteger(value) && value >= 1 && value <= 5,
                        "Rating must be a whole number between 1 and 5"
                    ),
                comment: requiredString(5000, "Comment"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const { productId } = parsed.data;
        const ratingValue = parsed.data.rating;
        const commentText = parsed.data.comment;
        const product = await prisma.product.findUnique({
            where: { id: productId },
            select: { id: true, active: true },
        });
        if (!product || !product.active) {
            return NextResponse.json({ error: "Product not found" }, { status: 404 });
        }
        // R3 (B2-24): one review per customer and product across
        // every status, so a hidden or trashed review cannot be
        // resubmitted without limit to pressure moderation. The
        // check and create run in a serializable transaction
        // with retry, the same pattern as checkout (B2-06); the
        // unique constraint is the Phase 4 structural fix.
        let review = null;
        for (let attempt = 0; attempt < 5 && !review; attempt++) {
            try {
                review = await prisma.$transaction(
                    async (tx) => {
                        const duplicate = await tx.review.findFirst({
                            where: { productId, userId },
                            select: { id: true },
                        });
                        if (duplicate) return null;
                        return tx.review.create({
                            data: {
                                productId,
                                rating: ratingValue,
                                comment: commentText,
                                userId,
                                status: "PENDING", // Require admin approval
                            },
                            include: {
                                user: { select: { name: true, username: true } },
                            },
                        });
                    },
                    { isolationLevel: "Serializable", maxWait: 10000, timeout: 20000 }
                );
                break;
            } catch (error) {
                const code = (error as { code?: string })?.code;
                if ((code === "P2034" || code === "P2002") && attempt < 4) continue;
                throw error;
            }
        }
        if (!review) {
            return NextResponse.json(
                { error: "You already reviewed this product. One review per customer keeps ratings honest; contact support if it needs correction." },
                { status: 409 }
            );
        }

        await notifyAdmins(
            "تقييم جديد", "New Review",
            "تمت إضافة تقييم جديد لمنتج", "A new product review has been added",
            "REVIEW"
        );

        return NextResponse.json(review);
    } catch (error) {
        console.error("[REVIEWS_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
