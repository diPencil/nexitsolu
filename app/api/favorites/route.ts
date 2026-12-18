import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/lib/shared/require-user";
import { parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { prismaErrorCode } from "@/lib/shared/admin-api";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

export async function GET(req: Request) {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    try {
        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        const where = { userId: auth.user.id };
        // Performance: home/store only need the favorited ids
        // to paint hearts; ?ids=1 skips the product join.
        if (new URL(req.url).searchParams.get("ids") === "1") {
            const ids = await prisma.favorite.findMany({
                where,
                select: { productId: true },
                orderBy: { createdAt: "desc" },
                take: 500,
            });
            return NextResponse.json(ids);
        }
        const [favorites, total] = await Promise.all([
            prisma.favorite.findMany({
                where,
                select: {
                    id: true, userId: true, productId: true, createdAt: true,
                    product: {
                        select: {
                            id: true, name: true, nameAr: true, price: true,
                            discountPrice: true, category: true, image: true,
                            stock: true, active: true,
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.favorite.count({ where }),
        ]);
        return listResponse(favorites, total, pagination.params);
    } catch (error) {
        return NextResponse.json({ error: "Failed to fetch favorites" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    try {
        // R2 (B2-12, B2-13): per-account toggle limit and zod
        // validation; an unknown or inactive product is a 404,
        // never a Prisma 500, and a concurrent toggle race maps
        // to the state the other request just wrote.
        const limited = rateLimitGuard(
            req,
            "toggle-favorites",
            RATE_LIMITS.toggle.limit,
            RATE_LIMITS.toggle.windowMs,
            auth.user.id
        );
        if (limited) return limited;
        const parsed = await parseBody(
            req,
            z.object({ productId: requiredString(100, "Product") })
        );
        if (!parsed.ok) return parsed.response;
        const { productId } = parsed.data;
        const userId = auth.user.id;

        const existing = await prisma.favorite.findUnique({
            where: {
                userId_productId: { userId, productId }
            }
        });

        if (existing) {
            try {
                await prisma.favorite.delete({
                    where: { id: existing.id }
                });
            } catch (deleteError) {
                if (prismaErrorCode(deleteError) !== "P2025") throw deleteError;
            }
            return NextResponse.json({ message: "Removed from favorites", status: 'removed' });
        } else {
            const product = await prisma.product.findUnique({
                where: { id: productId },
                select: { id: true, active: true },
            });
            if (!product || !product.active) {
                return NextResponse.json(
                    { error: "Product not found" },
                    { status: 404 }
                );
            }
            try {
                await prisma.favorite.create({
                    data: { userId, productId }
                });
            } catch (createError) {
                // Concurrent toggle created it first: that is the
                // state this request wanted, not a 500.
                if (prismaErrorCode(createError) !== "P2002") throw createError;
            }
            return NextResponse.json({ message: "Added to favorites", status: 'added' });
        }
    } catch (error) {
        return NextResponse.json({ error: "Failed to toggle favorite" }, { status: 500 });
    }
}
