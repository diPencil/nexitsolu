import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { notifyAdmins } from "@/lib/messaging/notifications";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { checkoutKeyMarker } from "@/lib/shared/conversion-links";
import { nullableString, optionalNumber, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { issueNumber } from "@/lib/shared/numbering";
import { prismaErrorCode } from "@/lib/shared/admin-api";

const DEPOSIT_PERCENT = 30;

function round2(n: number) {
    return Math.round(n * 100) / 100;
}

function nearlyEqual(a: number, b: number, eps = 0.02) {
    return Math.abs(a - b) <= eps;
}

const checkoutSchema = z.object({
    items: z
        .array(
            z.object({
                productId: requiredString(100, "Product"),
                quantity: z.union([z.number(), z.string()]),
            })
        )
        .min(1, "Cart is empty")
        .max(100, "Too many cart items"),
    total: optionalNumber("Order total"),
    shippingFee: optionalNumber("Shipping fee"),
    paidAmount: optionalNumber("Paid amount"),
    paymentMethod: optionalString(50, "Payment method"),
    paymentType: optionalString(50, "Payment type"),
    senderPhone: nullableString(60, "Sender phone"),
    transactionId: nullableString(200, "Transaction ID"),
    shippingName: requiredString(200, "Shipping name"),
    shippingPhone: requiredString(60, "Shipping phone"),
    shippingAddress: requiredString(1000, "Shipping address"),
    shippingCity: requiredString(200, "Shipping city"),
    checkoutKey: optionalString(100, "Checkout key"),
});

export async function GET() {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const orders = await prisma.order.findMany({
            where: {
                userId: (session.user as any).id,
            },
            include: {
                items: {
                    include: {
                        product: true,
                    },
                },
            },
            orderBy: {
                createdAt: "desc",
            },
        });

        return NextResponse.json(orders);
    } catch (error) {
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);

        if (!session) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Phase 3: zod schema strips unknown fields (a sent
        // userId, status, or paid flag can never reach Prisma).
        // Money is still recomputed and checked on the server.
        const parsed = await parseBody(req, checkoutSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const {
            items,
            total,
            shippingFee,
            paidAmount,
            paymentMethod,
            paymentType,
            senderPhone,
            transactionId,
            shippingName,
            shippingPhone,
            shippingAddress,
            shippingCity,
            checkoutKey,
        } = body;

        if (items.length === 0) {
            return NextResponse.json(
                { error: "Invalid order payload" },
                { status: 400 }
            );
        }

        const zone = await prisma.shippingZone.findFirst({
            where: { name: shippingCity, isActive: true },
        });
        if (!zone) {
            return NextResponse.json(
                { error: "Invalid shipping location" },
                { status: 400 }
            );
        }

        const fee = Number(shippingFee);
        if (Number.isNaN(fee) || !nearlyEqual(fee, zone.price)) {
            return NextResponse.json(
                { error: "Shipping fee mismatch" },
                { status: 400 }
            );
        }

        type Line = { productId: string; quantity: number; price: number };
        const validatedLines: Line[] = [];
        const lineByProduct = new Map<string, Line>();

        for (const item of items) {
            const qty = Number(item.quantity);
            if (!item.productId || !Number.isInteger(qty) || qty < 1 || qty > 1000) {
                return NextResponse.json(
                    { error: "Invalid cart item" },
                    { status: 400 }
                );
            }

            const product = await prisma.product.findUnique({
                where: { id: item.productId },
            });
            if (!product || !product.active) {
                return NextResponse.json(
                    { error: "Product unavailable" },
                    { status: 400 }
                );
            }
            if (product.stock < qty) {
                return NextResponse.json(
                    { error: "Insufficient stock for " + product.name },
                    { status: 400 }
                );
            }

            const unit =
                product.discountPrice != null
                    ? product.discountPrice
                    : product.price;
            const existingLine = lineByProduct.get(product.id);
            if (existingLine) {
                existingLine.quantity += qty;
                if (product.stock < existingLine.quantity) {
                    return NextResponse.json(
                        { error: "Insufficient stock for " + product.name },
                        { status: 400 }
                    );
                }
            } else {
                const line = { productId: product.id, quantity: qty, price: unit };
                lineByProduct.set(product.id, line);
                validatedLines.push(line);
            }
        }

        const subtotal = round2(
            validatedLines.reduce((s, l) => s + l.price * l.quantity, 0)
        );
        const serverTotal = round2(subtotal + zone.price);

        if (!nearlyEqual(Number(total), serverTotal)) {
            return NextResponse.json(
                { error: "Order total mismatch, refresh and try again" },
                { status: 400 }
            );
        }

        const method = (paymentMethod ?? "CASH_ON_DELIVERY") as string;
        if (
            !["CASH_ON_DELIVERY", "EWALLET", "INSTAPAY"].includes(method)
        ) {
            return NextResponse.json(
                { error: "Invalid payment method" },
                { status: 400 }
            );
        }

        let pType = (paymentType ?? "FULL") as string;
        if (method === "CASH_ON_DELIVERY") {
            pType = "FULL";
        }
        if (pType !== "FULL" && pType !== "DEPOSIT") {
            return NextResponse.json(
                { error: "Invalid payment type" },
                { status: 400 }
            );
        }

        const depositPart = round2((serverTotal * DEPOSIT_PERCENT) / 100);
        // Phase 1: cash on delivery collects nothing at order time, so
        // the stored paidAmount is honestly 0 until delivery. The
        // browser still sends the full amount as the amount due on
        // delivery; that claim is validated, not stored as collected.
        const isCod = method === "CASH_ON_DELIVERY";
        const claimedPaid = pType === "FULL" ? serverTotal : depositPart;
        const expectedPaid = isCod ? 0 : claimedPaid;

        if (!nearlyEqual(Number(paidAmount ?? 0), claimedPaid)) {
            return NextResponse.json(
                { error: "Paid amount does not match selected payment option" },
                { status: 400 }
            );
        }

        let trimmedSender: string | null = null;
        let trimmedTx: string | null = null;
        if (method === "EWALLET" || method === "INSTAPAY") {
            trimmedSender = String(senderPhone || "").trim();
            trimmedTx = String(transactionId || "").trim();
            if (!trimmedSender || !trimmedTx) {
                return NextResponse.json(
                    { error: "Sender phone and transaction ID are required" },
                    { status: 400 }
                );
            }
        }

        const userId = (session.user as any).id;

        // Phase 2 (C-12): one checkout, one order. The checkout page
        // sends a per-attempt idempotency key; a double click or a
        // retried request with the same key returns the order that
        // was already created instead of creating a duplicate. The
        // key is stored as a structured marker in the existing
        // notes field, no schema change.
        const key =
            typeof checkoutKey === "string" &&
            /^[A-Za-z0-9-]{8,80}$/.test(checkoutKey.trim())
                ? checkoutKey.trim()
                : null;
        if (key) {
            const existingOrder = await prisma.order.findFirst({
                where: {
                    userId,
                    notes: { contains: checkoutKeyMarker(key) },
                },
                include: {
                    items: { include: { product: true } },
                    user: { select: { name: true, email: true } },
                },
            });
            if (existingOrder) return NextResponse.json(existingOrder);
        }
        // A wallet or InstaPay transaction reference can pay for one
        // order only; reusing it is rejected, not double-counted.
        if (trimmedTx) {
            const txUsed = await prisma.order.findFirst({
                where: { transactionId: trimmedTx },
                select: { orderNumber: true },
            });
            if (txUsed) {
                return NextResponse.json(
                    {
                        error: `This transaction ID was already used for order ${txUsed.orderNumber || ""}. Check the reference and try again.`,
                    },
                    { status: 409 }
                );
            }
        }

        // Numbering (C-04): sequential server-issued number
        // inside the transaction, recorded in the activity log so
        // a deleted order number is never reused. A unique
        // collision retries the whole transaction, stock included.
        let order = null;
        for (let attempt = 0; attempt < 10 && !order; attempt++) {
            try {
                order = await prisma.$transaction(async (tx) => {
                    for (const line of validatedLines) {
                        const upd = await tx.product.updateMany({
                            where: {
                                id: line.productId,
                                stock: { gte: line.quantity },
                            },
                            data: { stock: { decrement: line.quantity } },
                        });
                        if (upd.count !== 1) {
                            throw new Error("STOCK_CONFLICT");
                        }
                    }
                    const orderNumber = await issueNumber(tx, "order", {
                        id: userId,
                        role: (session.user as any).role,
                    });
                    return tx.order.create({
                        data: {
                            userId,
                            total: serverTotal,
                            orderNumber,
                            paidAmount: expectedPaid,
                            paymentMethod: method,
                            paymentType: pType,
                            senderPhone: trimmedSender,
                            transactionId: trimmedTx,
                            shippingName: shippingName.trim(),
                            shippingPhone: shippingPhone.trim(),
                            shippingAddress: shippingAddress.trim(),
                            shippingCity: shippingCity.trim(),
                            notes: key ? checkoutKeyMarker(key) : null,
                            status: "PENDING",
                            items: {
                                create: validatedLines.map((line) => ({
                                    productId: line.productId,
                                    quantity: line.quantity,
                                    price: line.price,
                                })),
                            },
                        },
                        include: {
                            items: { include: { product: true } },
                            user: { select: { name: true, email: true } },
                        },
                    });
                });
            } catch (error) {
                if (prismaErrorCode(error) === "P2002" && attempt < 9) continue;
                throw error;
            }
        }
        if (!order) {
            return NextResponse.json(
                { error: "Could not place the order. Please try again." },
                { status: 500 }
            );
        }

        await notifyAdmins(
            "طلب جديد",
            "New Order",
            `طلب جديد ${order.orderNumber} من ${order.user.name || order.user.email} - ${serverTotal} EGP`,
            `New order ${order.orderNumber} from ${order.user.name || order.user.email} - ${serverTotal} EGP`,
            "ORDER"
        );

        await logBusinessActivity(sessionUser(session), {
            action: "ORDER_CREATE",
            summary: `Placed order ${order.orderNumber}, ${serverTotal} EGP`,
            resourceType: "Order",
            resourceId: order.id,
            req,
        });

        return NextResponse.json(order);
    } catch (error: unknown) {
        console.error(error);
        if (error instanceof Error && error.message === "STOCK_CONFLICT") {
            return NextResponse.json(
                {
                    error:
                        "An item just went out of stock, please update your cart and try again",
                },
                { status: 409 }
            );
        }
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
