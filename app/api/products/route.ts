import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { nullableString, optionalBoolean, optionalNumber, parseBody, requiredString, z } from "@/lib/shared/validation";
import { productConsistencyError, shippingZoneNamesOf } from "@/lib/shared/product-validation";
import {
    cleanString,
    finiteNumber,
    galleryUrlError,
    isValidMediaUrl,
    jsonError,
} from "@/lib/shared/admin-api";

const productFields = {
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
    image: nullableString(2000, "Product image"),
    gallery: nullableString(10000, "Gallery"),
    tag: nullableString(200, "Tag"),
    stock: optionalNumber("Stock"),
    shippingZones: z
        .union([z.array(z.string().max(200)).max(100), z.string().max(10000), z.null(), z.undefined()])
        .optional(),
    active: optionalBoolean("Active"),
};
const productCreateSchema = z.object({
    name: requiredString(300, "Product name"),
    category: requiredString(200, "Product category"),
    ...productFields,
});

// GET products, bounded and paginated (R1, B2-14 public part).
// Before this the list returned the whole table with order
// items joined per product, about 594 KB on the dev catalogue.
// Contract matches lib/shared/pagination: ?page and ?pageSize
// (max 100) return an envelope, no params keep the legacy bare
// array but capped, malformed params are a 400. Search matches
// name, Arabic name, and category.
// Performance: public catalogue pages are cached in memory
// for 30s (keyed by page/pageSize/search). Admin requests and
// searches with results changing under the user bypass it, so
// stock/price edits show within 30s at most for visitors.
const publicCache = new Map<string, { at: number; body: unknown; total: number }>();
const PUBLIC_TTL_MS = 30_000;

export async function GET(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        const isAdmin = session?.user && (session.user as any).role === "ADMIN";

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const { search } = pagination.params;
        const where = {
            ...(isAdmin ? {} : { active: true }),
            ...(search
                ? {
                      OR: [
                          { name: { contains: search } },
                          { nameAr: { contains: search } },
                          { category: { contains: search } },
                      ],
                  }
                : {}),
        };

        const cacheKey = !isAdmin
            ? `${pagination.params.page}:${pagination.params.pageSize}:${search}`
            : null;
        if (cacheKey) {
            const hit = publicCache.get(cacheKey);
            if (hit && Date.now() - hit.at < PUBLIC_TTL_MS) {
                return listResponse(hit.body as never[], hit.total, pagination.params, undefined, {
                    "Cache-Control": "public, max-age=30, stale-while-revalidate=120",
                });
            }
        }

        const [products, total] = await Promise.all([
            prisma.product.findMany({
            where,
            // Performance: list payload excludes LongText/gallery
            // (detail endpoint serves them) and counts relations
            // in SQL instead of loading every related id.
            select: {
                id: true, name: true, nameAr: true,
                description: true, descriptionAr: true,
                price: true, discountPrice: true, category: true,
                image: true, tag: true, stock: true,
                shippingZones: true, views: true, shares: true,
                active: true, createdAt: true, updatedAt: true,
                _count: { select: { favoritedBy: true, wishlistedBy: true, reviews: true } },
                // R2 (B2-11): sales aggregates are admin-only. The
                // public catalogue does not join order items at
                // all, so it neither discloses revenue nor grows
                // with sales history.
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
            },
            orderBy: { createdAt: "desc" },
            skip: pagination.params.skip,
            take: pagination.params.take,
            }),
            prisma.product.count({ where }),
        ]);

        // Map to include counts. Sales count, units sold, and
        // collected revenue are present only for admins (B2-11);
        // the fields are absent, not zeroed, for everyone else.
        const productsWithCounts = products.map((p: any) => {
            const orderItems = (p.orderItems ?? []) as Array<{
                quantity: number;
                price: number;
                order: { total: number; paidAmount: number | null };
            }>;
            return {
                ...p,
                // Cards show a short excerpt; the detail
                // endpoint serves the full text.
                description: p.description ? String(p.description).slice(0, 300) : p.description,
                descriptionAr: p.descriptionAr ? String(p.descriptionAr).slice(0, 300) : p.descriptionAr,
                favoriteCount: p._count.favoritedBy,
                wishlistCount: p._count.wishlistedBy,
                reviewCount: p._count.reviews,
                ...(isAdmin
                    ? {
                          salesCount: orderItems.length,
                          totalUnitsSold: orderItems.reduce(
                              (acc, item) => acc + item.quantity,
                              0
                          ),
                          // Collected revenue: each delivered line
                          // counts in proportion to what was
                          // actually paid on its order.
                          revenue:
                              Math.round(
                                  orderItems.reduce((acc, item) => {
                                      const ratio =
                                          item.order.total > 0
                                              ? Math.min(
                                                    1,
                                                    Math.max(
                                                        0,
                                                        (item.order.paidAmount ??
                                                            0) / item.order.total
                                                    )
                                                )
                                              : 0;
                                      return (
                                          acc +
                                          item.price * item.quantity * ratio
                                      );
                                  }, 0) * 100
                              ) / 100,
                      }
                    : {}),
                _count: undefined,
                orderItems: undefined,
            };
        });

        if (cacheKey) {
            publicCache.set(cacheKey, { at: Date.now(), body: productsWithCounts, total });
        }
        return listResponse(
            productsWithCounts,
            total,
            pagination.params,
            undefined,
            cacheKey
                ? { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" }
                : undefined
        );
    } catch (error) {
        console.error("Fetch products error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

// POST new product (Admin only)
export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(req, productCreateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const {
            name,
            nameAr,
            description,
            descriptionAr,
            longDescription,
            longDescriptionAr,
            price,
            discountPrice,
            category,
            image,
            gallery,
            tag,
            stock,
            shippingZones,
            active
        } = body;

        if (!cleanString(name)) return jsonError("Product name is required", 400);
        if (!cleanString(category)) return jsonError("Product category is required", 400);
        const priceValue = finiteNumber(price);
        if (priceValue === null || priceValue < 0) {
            return jsonError("Price must be a number of 0 or more", 400);
        }
        let discountValue: number | null = null;
        if (discountPrice !== undefined && discountPrice !== null) {
            const parsedDiscount = finiteNumber(discountPrice);
            if (parsedDiscount === null || parsedDiscount < 0) {
                return jsonError("Discount price must be a number of 0 or more", 400);
            }
            discountValue = parsedDiscount;
        }
        let stockValue = 0;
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
        // (C-17): store only a valid list of zone names.
        let shippingZonesValue: string | null = null;
        if (shippingZones !== undefined && shippingZones !== null) {
            if (Array.isArray(shippingZones)) {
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

        const consistencyError = await productConsistencyError({
            price: priceValue,
            discountPrice: discountValue,
            category,
            shippingZoneNames: shippingZoneNamesOf(shippingZonesValue),
        });
        if (consistencyError) return jsonError(consistencyError, 400);

        const product = await prisma.product.create({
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
                active: active !== undefined ? active : true
            },
        });

        await logBusinessActivity(sessionUser(session), {
            action: "PRODUCT_CREATE",
            summary: `Added product: ${product.name}`,
            resourceType: "Product",
            resourceId: product.id,
            req,
        });

        return NextResponse.json(product);
    } catch (error) {
        console.error(error);
        return jsonError("Internal Server Error", 500);
    }
}
