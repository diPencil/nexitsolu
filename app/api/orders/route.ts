import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { notifyAdmins } from "@/lib/messaging/notifications";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { checkoutKeyMarker } from "@/lib/shared/conversion-links";
import { findIdByNotesMarker } from "@/lib/shared/marker-search";
import { nullableString, optionalNumber, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { issueNumber } from "@/lib/shared/numbering";
import { prismaErrorCode } from "@/lib/shared/admin-api";
import { requireUser } from "@/lib/shared/require-user";
import {
    countOpenUnpaidOrders,
    expireUnpaidOrders,
    maxOpenUnpaidOrders,
} from "@/lib/shared/order-stock";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import {
    isTransferPaymentMethod,
    notesWithPendingVerification,
    withOrderPaymentStatus,
} from "@/lib/shared/order-payment";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

const DEPOSIT_PERCENT = 30;

function round2(n: number) {
    return Math.round(n * 100) / 100;
}

function nearlyEqual(a: number, b: number, eps = 0.02) {
    return Math.abs(a - b) <= eps;
}

/**
 * Lazy unpaid-order expiry is housekeeping. It must never fail
 * checkout or the order list, so a sweep error is logged with
 * its Prisma code and the request continues. The open-unpaid cap
 * and stock checks inside the order transaction stay strict.
 */
async function expireUnpaidOrdersBestEffort(userId: string): Promise<void> {
    try {
        await expireUnpaidOrders({ userId });
    } catch (error) {
        console.error(
            "[orders] lazy unpaid expiry failed, continuing:",
            prismaErrorCode(error) ?? "",
            error instanceof Error ? error.message : error
        );
    }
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

export async function GET(req: Request) {
    try {
        // R0 (B2-09): fail closed when the session has no id claim,
        // so the owner filter can never silently widen to all rows.
        const auth = await requireUser();
        if (!auth.ok) return auth.response;

        // R0 (B2-05): lazy expiry, no cron exists in this project.
        // Reading your orders first releases stock held by your own
        // stale unpaid PENDING orders.
        await expireUnpaidOrdersBestEffort(auth.user.id);

        // R3 (B2-14): bounded list. Legacy callers keep the bare
        // array (capped); ?page returns the shared envelope.
        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        const where = { userId: auth.user.id };
        const [orders, total] = await Promise.all([
            prisma.order.findMany({
            where,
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
            skip: pagination.params.skip,
            take: pagination.params.take,
            }),
            prisma.order.count({ where }),
        ]);

        return listResponse(
            orders.map(withOrderPaymentStatus),
            total,
            pagination.params
        );
    } catch (error) {
        console.error(
            "[orders] list failed:",
            prismaErrorCode(error) ?? "",
            error instanceof Error ? error.message : error
        );
        return NextResponse.json(
            { error: "Internal Server Error", code: prismaErrorCode(error) },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        // R0 (B2-05): checkout attempts are budgeted per account
        // and address, so stock cannot be drained by script.
        const limited = rateLimitGuard(
            req,
            "checkout",
            RATE_LIMITS.checkout.limit,
            RATE_LIMITS.checkout.windowMs,
            auth.user.id
        );
        if (limited) return limited;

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

        // R3 (B2-14): one batched product lookup for the whole
        // cart instead of one query per line in sequence.
        const cartProducts = await prisma.product.findMany({
            where: { id: { in: [...new Set(items.map((item) => item.productId))] } },
        });
        const productById = new Map(cartProducts.map((p) => [p.id, p]));

        for (const item of items) {
            const qty = Number(item.quantity);
            if (!item.productId || !Number.isInteger(qty) || qty < 1 || qty > 1000) {
                return NextResponse.json(
                    { error: "Invalid cart item" },
                    { status: 400 }
                );
            }

            const product = productById.get(item.productId);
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
        // Nothing is collected at order time. Cash on delivery is
        // collected at delivery; a wallet/InstaPay transfer is only
        // a claim until an admin verifies the reference, so the
        // order is created PENDING_VERIFICATION with paidAmount 0
        // and collected revenue excludes it. The browser still
        // sends the amount due or claimed as transferred; that
        // claim is validated, not stored as collected.
        const isTransfer = isTransferPaymentMethod(method);
        const claimedPaid = pType === "FULL" ? serverTotal : depositPart;
        const storedPaidAmount = 0;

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
            // R0 (B2-06): normalize the payment reference before it
            // is compared or stored, so spacing, hyphen, and case
            // variants of one reference cannot pay for two orders.
            trimmedTx = String(transactionId || "")
                .trim()
                .toUpperCase()
                .replace(/[\s-]+/g, "");
            if (!trimmedSender || !trimmedTx) {
                return NextResponse.json(
                    { error: "Sender phone and transaction ID are required" },
                    { status: 400 }
                );
            }
        }

        const userId = auth.user.id;

        // R0 (B2-05): release this account's stale unpaid orders
        // before the open-order cap and stock checks below.
        await expireUnpaidOrdersBestEffort(userId);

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
            // Binary marker search, not Prisma contains: contains
            // is a LIKE and production died on it with MySQL
            // error 1267 (illegal collation mix) before the order
            // could be created. See lib/shared/marker-search.ts.
            const existingId = await findIdByNotesMarker(
                prisma,
                "Order",
                checkoutKeyMarker(key),
                { userId }
            );
            const existingOrder = existingId
                ? await prisma.order.findUnique({
                      where: { id: existingId },
                      include: {
                          items: { include: { product: true } },
                          user: { select: { name: true, email: true } },
                      },
                  })
                : null;
            if (existingOrder) {
                return NextResponse.json(withOrderPaymentStatus(existingOrder));
            }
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

        // R0 (B2-05, B2-06): the idempotency key, the payment
        // reference, and the open-unpaid cap are re-checked INSIDE
        // a serializable transaction, not only before it. Two
        // concurrent submissions with the same key or reference
        // can no longer both pass a check-then-create race: one
        // commits, the other retries, sees the committed row, and
        // returns it (same key) or is refused (same reference).
        // The database unique constraints that would make this
        // structural belong to the owner-gated Phase 4 migration.
        // Numbering (C-04) stays inside the same transaction.
        let order = null;
        for (let attempt = 0; attempt < 10 && !order; attempt++) {
            try {
                order = await prisma.$transaction(async (tx) => {
                    if (key) {
                        const replayId = await findIdByNotesMarker(
                            tx,
                            "Order",
                            checkoutKeyMarker(key),
                            { userId }
                        );
                        if (replayId) {
                            throw new Error(`CHECKOUT_REPLAY:${replayId}`);
                        }
                    }
                    if (trimmedTx) {
                        const txUsed = await tx.order.findFirst({
                            where: { transactionId: trimmedTx },
                            select: { orderNumber: true },
                        });
                        if (txUsed) {
                            throw new Error(
                                `TX_REF_USED:${txUsed.orderNumber || ""}`
                            );
                        }
                    }
                    // Every new order starts unpaid (cash on
                    // delivery, or a transfer awaiting
                    // verification), so the open-unpaid cap
                    // applies to all of them.
                    const openUnpaid = await countOpenUnpaidOrders(
                        userId,
                        tx
                    );
                    if (openUnpaid >= maxOpenUnpaidOrders()) {
                        throw new Error("OPEN_UNPAID_CAP");
                    }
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
                            paidAmount: storedPaidAmount,
                            paymentMethod: method,
                            paymentType: pType,
                            senderPhone: trimmedSender,
                            transactionId: trimmedTx,
                            shippingName: shippingName.trim(),
                            shippingPhone: shippingPhone.trim(),
                            shippingAddress: shippingAddress.trim(),
                            shippingCity: shippingCity.trim(),
                            notes: isTransfer
                                ? notesWithPendingVerification(
                                      key ? checkoutKeyMarker(key) : null
                                  )
                                : key
                                  ? checkoutKeyMarker(key)
                                  : null,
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
                }, { isolationLevel: "Serializable", maxWait: 10000, timeout: 20000 });
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "";
                if (message.startsWith("CHECKOUT_REPLAY:")) {
                    const replayId = message.slice("CHECKOUT_REPLAY:".length);
                    const existingOrder = await prisma.order.findUnique({
                        where: { id: replayId },
                        include: {
                            items: { include: { product: true } },
                            user: { select: { name: true, email: true } },
                        },
                    });
                    if (existingOrder) {
                        return NextResponse.json(
                            withOrderPaymentStatus(existingOrder)
                        );
                    }
                    throw error;
                }
                if (message.startsWith("TX_REF_USED:")) {
                    const usedFor = message.slice("TX_REF_USED:".length);
                    return NextResponse.json(
                        {
                            error: `This transaction ID was already used for order ${usedFor}. Check the reference and try again.`,
                        },
                        { status: 409 }
                    );
                }
                if (message === "OPEN_UNPAID_CAP") {
                    return NextResponse.json(
                        {
                            error: `You already have ${maxOpenUnpaidOrders()} unpaid orders waiting. Pay or cancel one before placing another order.`,
                            errorAr: "لديك طلبات غير مدفوعة بانتظار الدفع. ادفع أو ألغِ أحدها قبل إنشاء طلب جديد.",
                            code: "OPEN_UNPAID_CAP",
                        },
                        { status: 409 }
                    );
                }
                // Unique collision (order number), serialization
                // failure, or deadlock: retry the whole transaction,
                // stock included. The in-transaction checks above
                // then resolve a same-key or same-reference race
                // against the committed winner.
                const code = prismaErrorCode(error);
                const retryable =
                    code === "P2002" ||
                    code === "P2034" ||
                    // One retry after a transaction timeout on a
                    // slow shared-hosting database. The failed
                    // transaction rolled back and the idempotency
                    // and reference checks rerun inside the retry,
                    // so a retry cannot duplicate the order.
                    (code === "P2028" && attempt < 1) ||
                    /deadlock|serialization|lock wait timeout/i.test(message);
                if (retryable && attempt < 9) continue;
                throw error;
            }
        }
        if (!order) {
            return NextResponse.json(
                { error: "Could not place the order. Please try again." },
                { status: 500 }
            );
        }

        // Side effects after the order commits are best effort.
        // notifyAdmins and recordActivity already swallow their
        // own errors; these guards keep a future change there
        // from ever turning a placed order into a 500, which
        // would also invite a duplicate retry from the customer.
        try {
            await notifyAdmins(
                "طلب جديد",
                "New Order",
                isTransfer
                    ? `طلب جديد ${order.orderNumber} من ${order.user.name || order.user.email} - ${serverTotal} EGP - الدفع بانتظار التحقق`
                    : `طلب جديد ${order.orderNumber} من ${order.user.name || order.user.email} - ${serverTotal} EGP`,
                isTransfer
                    ? `New order ${order.orderNumber} from ${order.user.name || order.user.email} - ${serverTotal} EGP - payment awaiting verification`
                    : `New order ${order.orderNumber} from ${order.user.name || order.user.email} - ${serverTotal} EGP`,
                "ORDER"
            );
        } catch (error) {
            console.error("[orders] admin notification failed:", error);
        }

        try {
            await logBusinessActivity(sessionUser(session), {
                action: "ORDER_CREATE",
                summary: `Placed order ${order.orderNumber}, ${serverTotal} EGP`,
                resourceType: "Order",
                resourceId: order.id,
                req,
            });
        } catch (error) {
            console.error("[orders] activity log failed:", error);
        }

        return NextResponse.json(withOrderPaymentStatus(order));
    } catch (error: unknown) {
        const code = prismaErrorCode(error);
        // Log the Prisma code first so a production failure is
        // diagnosable from the server log alone (for example
        // P2021 or P2022 means a table or column in the live
        // database does not match prisma/schema.prisma). No
        // request data or secret is logged.
        console.error(
            "[orders] create failed:",
            code ?? "",
            error instanceof Error ? error.message : error
        );
        if (error instanceof Error && error.message === "STOCK_CONFLICT") {
            return NextResponse.json(
                {
                    error:
                        "An item just went out of stock, please update your cart and try again",
                },
                { status: 409 }
            );
        }
        // Known data conflicts are the customer's to resolve by
        // refreshing the cart, not a server fault.
        if (code === "P2002" || code === "P2003" || code === "P2025") {
            return NextResponse.json(
                {
                    error:
                        "Your cart changed while placing the order, please refresh and try again",
                    code,
                },
                { status: 409 }
            );
        }
        return NextResponse.json(
            { error: "Internal Server Error", code },
            { status: 500 }
        );
    }
}
