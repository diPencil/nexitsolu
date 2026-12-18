import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { jsonError } from "@/lib/shared/admin-api";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

/**
 * Phase 2 (A-27): the admin product list has its own endpoint that
 * always includes hidden and inactive products, so a hidden product
 * can always be found, edited, and reactivated from admin. The
 * public /api/products keeps filtering to active products for
 * everyone except a signed-in admin.
 */
export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const categoryParam = searchParams.get("category");
        const activeParam = searchParams.get("active");
        let activeFilter: boolean | undefined;
        if (activeParam !== null && activeParam !== "") {
            if (activeParam === "true") activeFilter = true;
            else if (activeParam === "false") activeFilter = false;
            else return jsonError("Invalid active filter. Use true or false.", 400);
        }
        const { search } = pagination.params;
        // The admin category filter also matches the product tag,
        // preserving the previous client-side filter behavior.
        const where = {
            ...(activeFilter !== undefined ? { active: activeFilter } : {}),
            AND: [
                ...(categoryParam
                    ? [{ OR: [{ category: categoryParam }, { tag: categoryParam }] }]
                    : []),
                ...(search
                    ? [{ OR: [
                          { name: { contains: search } },
                          { nameAr: { contains: search } },
                          { category: { contains: search } },
                          { tag: { contains: search } },
                      ] }]
                    : []),
            ],
        };
        const [products, total, allCount, stockTotals] = await Promise.all([
            prisma.product.findMany({
                where,
                include: {
                    favoritedBy: { select: { id: true } },
                    wishlistedBy: { select: { id: true } },
                    reviews: { select: { id: true } },
                    orderItems: {
                        where: { order: { status: "DELIVERED" } },
                        select: {
                            quantity: true,
                            price: true,
                            order: { select: { total: true, paidAmount: true } },
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.product.count({ where }),
            prisma.product.count(),
            prisma.product.aggregate({ _sum: { stock: true } }),
        ]);

        const productsWithCounts = products.map((p) => ({
            ...p,
            favoriteCount: p.favoritedBy.length,
            wishlistCount: p.wishlistedBy.length,
            reviewCount: p.reviews.length,
            salesCount: p.orderItems.length,
            totalUnitsSold: p.orderItems.reduce((acc, item) => acc + item.quantity, 0),
            revenue: Math.round(
                p.orderItems.reduce((acc, item) => {
                    const ratio = item.order.total > 0
                        ? Math.min(1, Math.max(0, (item.order.paidAmount ?? 0) / item.order.total))
                        : 0;
                    return acc + item.price * item.quantity * ratio;
                }, 0) * 100
            ) / 100,
            favoritedBy: undefined,
            wishlistedBy: undefined,
            reviews: undefined,
            orderItems: undefined,
        }));

        return listResponse(productsWithCounts, total, pagination.params, {
            allCount,
            totalStockUnits: stockTotals._sum.stock ?? 0,
        });
    } catch (error) {
        console.error("Admin products error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
