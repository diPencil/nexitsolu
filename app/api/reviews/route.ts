import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { notifyAdmins } from "@/lib/messaging/notifications";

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
        const reviews = await prisma.review.findMany({
            where: {
                productId,
                OR: [
                    { status: "APPROVED" },
                    ...(ownId ? [{ status: "PENDING", userId: ownId }] : []),
                ],
            },
            include: {
                user: {
                    select: {
                        name: true,
                        username: true,
                        id: true
                    }
                },
                messages: {
                    orderBy: { createdAt: 'asc' }
                }
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        return NextResponse.json(reviews);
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

        const body = await req.json();
        const { productId, rating, comment } = body;

        if (!productId || rating === undefined || !comment) {
            return new NextResponse("Missing required fields", { status: 400 });
        }
        const ratingValue = Number(rating);
        if (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 5) {
            return NextResponse.json(
                { error: "Rating must be a whole number between 1 and 5" },
                { status: 400 }
            );
        }
        const commentText = typeof comment === "string" ? comment.trim() : "";
        if (!commentText || commentText.length > 5000) {
            return NextResponse.json(
                { error: "Comment is required and must be 5000 characters or less" },
                { status: 400 }
            );
        }
        const product = await prisma.product.findUnique({
            where: { id: String(productId) },
            select: { id: true },
        });
        if (!product) {
            return NextResponse.json({ error: "Product not found" }, { status: 404 });
        }
        const duplicate = await prisma.review.findFirst({
            where: {
                productId: String(productId),
                userId: (session.user as any).id,
                status: { in: ["PENDING", "APPROVED"] },
            },
            select: { id: true },
        });
        if (duplicate) {
            return NextResponse.json(
                { error: "You already reviewed this product. Your review is kept as written." },
                { status: 409 }
            );
        }

        const review = await prisma.review.create({
            data: {
                productId,
                rating: ratingValue,
                comment: commentText,
                userId: (session.user as any).id,
                status: "PENDING", // Require admin approval
            },
            include: {
                user: { select: { name: true, username: true } }
            }
        });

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
