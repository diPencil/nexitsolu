import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { parseBody, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * R2 (B2-16): view/share counters are rate limited per address
 * and product, inactive or unknown products are a plain 404, the
 * body is zod-validated, and errors use the generic shape used
 * everywhere else. The old handler returned error.message and
 * error.stack to the client.
 */
export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const productId = typeof id === "string" ? id.trim() : "";
        if (!productId || productId.length > 100) {
            return NextResponse.json(
                { error: "Product not found" },
                { status: 404 }
            );
        }

        const limited = rateLimitGuard(
            req,
            "product-stats",
            RATE_LIMITS.productStats.limit,
            RATE_LIMITS.productStats.windowMs,
            productId
        );
        if (limited) return limited;

        const parsed = await parseBody(
            req,
            z.object({ type: z.enum(["view", "share"]) })
        );
        if (!parsed.ok) return parsed.response;
        const { type } = parsed.data;

        const existing = await prisma.product.findUnique({
            where: { id: productId },
            select: { id: true, active: true },
        });
        if (!existing || !existing.active) {
            return NextResponse.json(
                { error: "Product not found" },
                { status: 404 }
            );
        }

        const product = await prisma.product.update({
            where: { id: productId },
            data: {
                [type === "view" ? "views" : "shares"]: { increment: 1 },
            },
            select: { views: true, shares: true },
        });

        return NextResponse.json({
            success: true,
            views: product.views,
            shares: product.shares,
        });
    } catch (error) {
        console.error("Stats update error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
