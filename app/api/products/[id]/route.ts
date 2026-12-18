import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import {
    finiteNumber,
    hasReferences,
    galleryUrlError,
    isValidMediaUrl,
    jsonError,
    prismaErrorCode,
    referenceConflict,
    type ReferenceCount,
} from "@/lib/shared/admin-api";
import { requireAdmin } from "@/lib/shared/require-admin";
import { nullableString, optionalBoolean, optionalNumber, parseBody, requiredString, z } from "@/lib/shared/validation";
import { productConsistencyError, shippingZoneNamesOf } from "@/lib/shared/product-validation";

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const session = await getServerSession(authOptions);
        const isAdmin = session?.user && (session.user as any).role === "ADMIN";

        const product = await prisma.product.findUnique({
            where: { 
                id,
                ...(isAdmin ? {} : { active: true })
            },
            include: {
                favoritedBy: { select: { id: true } },
                wishlistedBy: { select: { id: true } },
                reviews: { select: { id: true } },
                // R2 (B2-11): admin-only sales aggregates, as in
                // the list endpoint.
                ...(isAdmin
                    ? {
                          orderItems: {
                              where: { order: { status: "DELIVERED" } },
                              select: {
                                  quantity: true,
                                  price: true,
                                  order: {
                                      select: { total: true, paidAmount: true },
                                  },
                              },
                          },
                      }
                    : {}),
            }
        });

        if (!product) {
            return jsonError("Product not found", 404);
        }

        const orderItems = ((product as any).orderItems ?? []) as Array<{
            quantity: number;
            price: number;
            order: { total: number; paidAmount: number | null };
        }>;
        const productWithCounts = {
            ...product,
            favoriteCount: product.favoritedBy.length,
            wishlistCount: product.wishlistedBy.length,
            reviewCount: product.reviews.length,
            ...(isAdmin
                ? {
                      salesCount: orderItems.length,
                      totalUnitsSold: orderItems.reduce(
                          (acc, item) => acc + item.quantity,
                          0
                      ),
                      // Collected revenue, proportional to
                      // paidAmount per order.
                      revenue:
                          Math.round(
                              orderItems.reduce((acc, item) => {
                                  const ratio =
                                      item.order.total > 0
                                          ? Math.min(
                                                1,
                                                Math.max(
                                                    0,
                                                    (item.order.paidAmount ?? 0) /
                                                        item.order.total
                                                )
                                            )
                                          : 0;
                                  return acc + item.price * item.quantity * ratio;
                              }, 0) * 100
                          ) / 100,
                  }
                : {}),
            favoritedBy: undefined,
            wishlistedBy: undefined,
            reviews: undefined,
            orderItems: undefined,
        };

        return NextResponse.json(productWithCounts);
    } catch (error) {
        console.error("Fetch product error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

const productUpdateSchema = z.object({
    name: requiredString(300, "Product name").optional(),
    nameAr: nullableString(300, "Arabic name"),
    description: nullableString(5000, "Description"),
    descriptionAr: nullableString(5000, "Arabic description"),
    longDescription: nullableString(20000, "Long description"),
    longDescriptionAr: nullableString(20000, "Arabic long description"),
    price: optionalNumber("Price"),
    discountPrice: z
        .union([z.number(), z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined) return undefined;
            if (value === null || (typeof value === "string" && value.trim() === "")) return null;
            const parsed = typeof value === "number" ? value : Number(value);
            if (!Number.isFinite(parsed)) {
                ctx.addIssue({ code: "custom", message: "Discount price must be a number" });
                return z.NEVER;
            }
            return parsed;
        }),
    category: requiredString(200, "Product category").optional(),
    image: nullableString(2000, "Product image"),
    gallery: nullableString(10000, "Gallery"),
    tag: nullableString(200, "Tag"),
    stock: optionalNumber("Stock"),
    shippingZones: z
        .union([z.array(z.string().max(200)).max(100), z.string().max(10000), z.null(), z.undefined()])
        .optional(),
    active: optionalBoolean("Active"),
});

export async function PUT(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { id } = await params;
        if (!id) return jsonError("Missing id", 400);
        const parsed = await parseBody(req, productUpdateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const {
            name, nameAr, description, descriptionAr,
            longDescription, longDescriptionAr,
            price, discountPrice, category, image,
            gallery, tag, stock, shippingZones, active
        } = body;

        // Malformed numbers are a 400, never NaN into Prisma (B-24).
        let priceValue: number | undefined;
        if (price !== undefined) {
            const parsedPrice = finiteNumber(price);
            if (parsedPrice === null || parsedPrice < 0) {
                return jsonError("Price must be a number of 0 or more", 400);
            }
            priceValue = parsedPrice;
        }
        let discountValue: number | null | undefined;
        if (discountPrice !== undefined) {
            if (discountPrice === null) {
                discountValue = null;
            } else {
                const parsedDiscount = finiteNumber(discountPrice);
                if (parsedDiscount === null || parsedDiscount < 0) {
                    return jsonError("Discount price must be a number of 0 or more", 400);
                }
                discountValue = parsedDiscount;
            }
        }
        let stockValue: number | undefined;
        if (stock !== undefined) {
            const parsedStock = finiteNumber(stock);
            if (parsedStock === null || !Number.isInteger(parsedStock) || parsedStock < 0) {
                return jsonError("Stock must be a whole number of 0 or more", 400);
            }
            stockValue = parsedStock;
        }
        if (image && !isValidMediaUrl(image)) {
            return jsonError("Product image must be an http://, https://, or site-relative URL", 400);
        }
        const galleryError = galleryUrlError(gallery);
        if (galleryError) return jsonError(galleryError, 400);
        if (active !== undefined && typeof active !== "boolean") {
            return jsonError("Active must be true or false", 400);
        }
        // shippingZones is a JSON array stored in a String column
        // (C-17): reject malformed values instead of storing data
        // that crashes readers later.
        let shippingZonesValue: string | null | undefined;
        if (shippingZones !== undefined) {
            if (shippingZones === null || shippingZones === "") {
                shippingZonesValue = null;
            } else if (Array.isArray(shippingZones)) {
                if (!shippingZones.every((zone: unknown) => typeof zone === "string")) {
                    return jsonError("shippingZones must be a list of zone names", 400);
                }
                shippingZonesValue = JSON.stringify(shippingZones);
            } else if (typeof shippingZones === "string") {
                try {
                    const parsedZones: unknown = JSON.parse(shippingZones);
                    if (
                        !Array.isArray(parsedZones) ||
                        !parsedZones.every((zone) => typeof zone === "string")
                    ) {
                        return jsonError("shippingZones must be a JSON list of zone names", 400);
                    }
                    shippingZonesValue = shippingZones;
                } catch {
                    return jsonError("shippingZones must be a JSON list of zone names", 400);
                }
            } else {
                return jsonError("shippingZones must be a JSON list of zone names", 400);
            }
        }
        const existing = await prisma.product.findUnique({
            where: { id },
            select: { id: true, price: true, discountPrice: true, category: true, shippingZones: true },
        });
        if (!existing) return jsonError("Product not found", 404);

        // R3 (B2-27): validate the effective product (stored row
        // merged with this partial update), so lowering the price
        // below an existing discount, or renaming into a category
        // or zone that does not exist, is refused like on create.
        // A legacy row that is already inconsistent only blocks
        // updates that touch price, discount, category, or zones,
        // so unrelated edits (stock, text) stay possible.
        const touchesConsistency =
            priceValue !== undefined ||
            discountValue !== undefined ||
            category !== undefined ||
            shippingZonesValue !== undefined;
        if (touchesConsistency) {
            const consistencyError = await productConsistencyError({
                price: priceValue ?? existing.price,
                discountPrice:
                    discountValue !== undefined ? discountValue : existing.discountPrice,
                category: category ?? existing.category,
                shippingZoneNames: shippingZoneNamesOf(
                    shippingZonesValue !== undefined
                        ? shippingZonesValue
                        : existing.shippingZones
                ),
            });
            if (consistencyError) return jsonError(consistencyError, 400);
        }

        const product = await prisma.product.update({
            where: { id },
            data: {
                name,
                nameAr,
                description,
                descriptionAr,
                longDescription,
                longDescriptionAr,
                price: priceValue,
                discountPrice: discountValue,
                category,
                image,
                gallery,
                tag,
                stock: stockValue,
                shippingZones: shippingZonesValue,
                active: active !== undefined ? active : undefined
            },
        });

        await logBusinessActivity(sessionUser(session), {
            action: "PRODUCT_UPDATE",
            summary: `Updated product: ${product.name}`,
            resourceType: "Product",
            resourceId: product.id,
            req,
        });

        return NextResponse.json(product);
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Product not found", 404);
        console.error("Update product error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { id } = await params;
        if (!id) return jsonError("Missing id", 400);

        const existing = await prisma.product.findUnique({
            where: { id },
            select: { name: true },
        });
        if (!existing) return jsonError("Product not found", 404);

        // Phase 0 guard (C-01): a referenced product is never cascade
        // deleted. The old code wiped order items and reviews first and
        // then failed on purchases, destroying order history.
        const [orderItems, reviews, purchases, favorites, wishlist] =
            await Promise.all([
                prisma.orderItem.count({ where: { productId: id } }),
                prisma.review.count({ where: { productId: id } }),
                prisma.purchase.count({ where: { productId: id } }),
                prisma.favorite.count({ where: { productId: id } }),
                prisma.wishlist.count({ where: { productId: id } }),
            ]);
        const refs: ReferenceCount[] = [
            { one: "order item", many: "order items", count: orderItems },
            { one: "review", many: "reviews", count: reviews },
            { one: "purchase", many: "purchases", count: purchases },
            { one: "favorite", many: "favorites", count: favorites },
            { one: "wishlist item", many: "wishlist items", count: wishlist },
        ];
        if (hasReferences(refs)) {
            return referenceConflict(
                "delete this product",
                refs,
                "Hide this product instead (set active to false) to keep its history."
            );
        }

        await prisma.$transaction(async (tx) => {
            await tx.product.delete({ where: { id } });
        });

        await logBusinessActivity(sessionUser(session), {
            action: "PRODUCT_DELETE",
            summary: `Deleted product: ${existing.name}`,
            resourceType: "Product",
            resourceId: id,
            req,
        });

        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        const code = prismaErrorCode(error);
        if (code === "P2025") return jsonError("Product not found", 404);
        if (code === "P2003") {
            return jsonError(
                "Cannot delete this product because new records now reference it. Hide this product instead (set active to false).",
                409
            );
        }
        console.error("Delete product error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
