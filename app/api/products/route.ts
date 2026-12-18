import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { nullableString, optionalBoolean, optionalNumber, parseBody, requiredString, z } from "@/lib/shared/validation";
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

// GET all products
export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        const isAdmin = session?.user && (session.user as any).role === "ADMIN";

        const products = await prisma.product.findMany({
            where: isAdmin ? {} : { active: true },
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
                }
            },
            orderBy: { createdAt: "desc" },
        });

        // Map to include counts
        const productsWithCounts = products.map(p => ({
            ...p,
            favoriteCount: p.favoritedBy.length,
            wishlistCount: p.wishlistedBy.length,
            reviewCount: p.reviews.length,
            salesCount: p.orderItems.length,
            totalUnitsSold: p.orderItems.reduce((acc, item) => acc + item.quantity, 0),
            // Collected revenue: each delivered line counts in
            // proportion to what was actually paid on its order.
            revenue: Math.round(p.orderItems.reduce((acc, item) => {
                const ratio = item.order.total > 0
                    ? Math.min(1, Math.max(0, (item.order.paidAmount ?? 0) / item.order.total))
                    : 0;
                return acc + item.price * item.quantity * ratio;
            }, 0) * 100) / 100,
            favoritedBy: undefined, // Remove to keep response light
            wishlistedBy: undefined,
            reviews: undefined,
            orderItems: undefined
        }));

        return NextResponse.json(productsWithCounts);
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
