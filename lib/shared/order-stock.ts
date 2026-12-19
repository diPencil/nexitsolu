import { prisma } from "@/lib/db/prisma";

/**
 * R0 (B2-05): unpaid PENDING orders must not hold stock forever.
 *
 * Policy, in one place so the owner can tune it:
 * - An order that is still PENDING and has collected nothing
 *   (paidAmount null or 0, which includes cash on delivery before
 *   delivery and wallet/InstaPay transfers still awaiting admin
 *   verification) expires after UNPAID_ORDER_EXPIRY_HOURS, default 72.
 *   Expiry cancels the order and restores its stock exactly once.
 * - Paid orders, and orders an admin has moved past PENDING
 *   (PROCESSING, SHIPPED, DELIVERED), are never expired here.
 * - One account may hold at most MAX_OPEN_UNPAID_ORDERS such open
 *   unpaid orders, default 5, enforced at checkout.
 * - A customer may cancel their own unpaid PENDING order, which
 *   restores stock exactly once through the same code path.
 *
 * There is no cron or queue in this project (B2-23), so expiry is
 * lazy: it runs when the owner lists or places orders, in bounded
 * batches. Both numbers are overridable by environment variable
 * without a code change.
 */

function envPositiveInt(name: string, fallback: number): number {
    const raw = process.env[name];
    if (!raw) return fallback;
    const value = Number(raw);
    return Number.isInteger(value) && value > 0 ? value : fallback;
}

export function unpaidOrderExpiryHours(): number {
    return envPositiveInt("ORDER_UNPAID_EXPIRY_HOURS", 72);
}

export function maxOpenUnpaidOrders(): number {
    return envPositiveInt("ORDER_MAX_OPEN_UNPAID", 5);
}

const UNPAID_WHERE = {
    status: "PENDING" as const,
    OR: [{ paidAmount: null }, { paidAmount: { lte: 0 } }],
};

/** Open unpaid PENDING orders for one account (the checkout cap). */
export async function countOpenUnpaidOrders(
    userId: string,
    client: Pick<typeof prisma, "order"> = prisma
): Promise<number> {
    return client.order.count({ where: { ...UNPAID_WHERE, userId } });
}

type CancelOutcome =
    | { ok: true; orderId: string; orderNumber: string | null }
    | { ok: false; reason: "not-found" | "not-cancellable" | "paid" | "conflict" };

/**
 * Cancel one unpaid PENDING order and restore its stock exactly
 * once. The conditional update (status still PENDING, still unpaid)
 * is the guard: concurrent repeats, an admin cancel, and lazy
 * expiry can race, but only the winner restocks and notifies.
 */
async function cancelUnpaidPendingOrder(
    orderId: string,
    marker: string,
    notification: { title: string; message: string }
): Promise<CancelOutcome> {
    const existing = await prisma.order.findUnique({
        where: { id: orderId },
        select: {
            id: true,
            userId: true,
            status: true,
            paidAmount: true,
            orderNumber: true,
            notes: true,
        },
    });
    if (!existing) return { ok: false, reason: "not-found" };
    if (existing.status === "CANCELLED") {
        return { ok: true, orderId: existing.id, orderNumber: existing.orderNumber };
    }
    if (existing.status !== "PENDING") {
        return { ok: false, reason: "not-cancellable" };
    }
    if ((existing.paidAmount ?? 0) > 0) {
        return { ok: false, reason: "paid" };
    }
    const notes = existing.notes
        ? `${existing.notes} [${marker}]`
        : `[${marker}]`;
    try {
        await prisma.$transaction(async (tx) => {
            const changed = await tx.order.updateMany({
                where: {
                    id: orderId,
                    status: "PENDING",
                    OR: [{ paidAmount: null }, { paidAmount: { lte: 0 } }],
                },
                data: { status: "CANCELLED", notes },
            });
            if (changed.count !== 1) throw new Error("ORDER_CANCEL_CONFLICT");
            const items = await tx.orderItem.findMany({
                where: { orderId },
                select: { productId: true, quantity: true },
            });
            for (const item of items) {
                await tx.product.updateMany({
                    where: { id: item.productId },
                    data: { stock: { increment: item.quantity } },
                });
            }
            await tx.notification.create({
                data: {
                    userId: existing.userId,
                    title: notification.title,
                    message: notification.message,
                    type: "ORDER",
                },
            });
        });
    } catch (error) {
        if (error instanceof Error && error.message === "ORDER_CANCEL_CONFLICT") {
            return { ok: false, reason: "conflict" };
        }
        throw error;
    }
    return { ok: true, orderId: existing.id, orderNumber: existing.orderNumber };
}

/**
 * Lazy expiry of stale unpaid PENDING orders, bounded per call.
 * Pass a userId to expire only that account's orders (the read and
 * checkout paths), or omit it for a global sweep.
 */
export async function expireUnpaidOrders(options?: {
    userId?: string;
    limit?: number;
}): Promise<number> {
    const cutoff = new Date(
        Date.now() - unpaidOrderExpiryHours() * 60 * 60 * 1000
    );
    const stale = await prisma.order.findMany({
        where: {
            ...UNPAID_WHERE,
            createdAt: { lt: cutoff },
            ...(options?.userId ? { userId: options.userId } : {}),
        },
        select: { id: true, orderNumber: true },
        orderBy: { createdAt: "asc" },
        take: Math.min(Math.max(options?.limit ?? 50, 1), 200),
    });
    let expired = 0;
    for (const order of stale) {
        const label = order.orderNumber ?? order.id.slice(-6).toUpperCase();
        // Lazy expiry is housekeeping, never a reason to fail the
        // request that triggered it (checkout or order list). One
        // stale order that cannot be cancelled, for example
        // because a side-effect table has drifted, is logged and
        // skipped; the next sweep retries it.
        try {
            const result = await cancelUnpaidPendingOrder(
                order.id,
                `expired-unpaid:${new Date().toISOString()}`,
                {
                    title: "Order Update",
                    message: `Your unpaid order #${label} expired after ${unpaidOrderExpiryHours()} hours and was cancelled. The reserved stock was released.`,
                }
            );
            if (result.ok) expired += 1;
        } catch (error) {
            console.error(
                `[order-stock] expiry of stale order ${label} failed, continuing:`,
                error instanceof Error ? error.message : error
            );
        }
    }
    return expired;
}

/** Customer self-cancel: own unpaid PENDING orders only. */
export async function cancelOwnUnpaidOrder(
    userId: string,
    orderId: string
): Promise<CancelOutcome> {
    const owned = await prisma.order.findFirst({
        where: { id: orderId, userId },
        select: { id: true, orderNumber: true },
    });
    if (!owned) return { ok: false, reason: "not-found" };
    const label = owned.orderNumber ?? owned.id.slice(-6).toUpperCase();
    return cancelUnpaidPendingOrder(orderId, "cancelled-by-customer", {
        title: "Order Update",
        message: `Your order #${label} was cancelled. The reserved stock was released.`,
    });
}
