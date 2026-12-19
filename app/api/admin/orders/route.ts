import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    hasReferences,
    jsonError,
    prismaErrorCode,
    referenceConflict,
    type ReferenceCount,
} from "@/lib/shared/admin-api";
import {
    canTransition,
    parseStatus,
    transitionError,
} from "@/lib/shared/status-transitions";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";
import {
    PAYMENT_PAID_MARKER,
    PAYMENT_PENDING_VERIFICATION_MARKER,
    claimedPaymentAmount,
    deriveOrderPaymentStatus,
    hasPaymentRejection,
    notesAfterPaymentRejected,
    notesAfterPaymentVerified,
    withOrderPaymentStatus,
} from "@/lib/shared/order-payment";
import {
    countByNotesMarker,
    findIdByNotesMarker,
    findIdsByNotesMarker,
} from "@/lib/shared/marker-search";

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        // Phase 3: server pagination, search, and status filter.
        // The summary carries whole-list status counts so the
        // filter tabs stay honest when one page is loaded.
        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const statusParam = searchParams.get("status");
        let statusFilter: string | undefined;
        if (statusParam && statusParam !== "ALL") {
            const parsedStatus = parseStatus("order", statusParam);
            if (!parsedStatus) {
                return jsonError(
                    "Invalid order status filter. Use PENDING, PROCESSING, SHIPPED, DELIVERED, or CANCELLED.",
                    400
                );
            }
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        // Derived payment filter (no paymentStatus column; see
        // lib/shared/order-payment.ts). PENDING_VERIFICATION is
        // the admin work queue for wallet/InstaPay transfers.
        const paymentParam = searchParams.get("payment");
        let paymentWhere: Record<string, unknown> | undefined;
        if (paymentParam && paymentParam !== "ALL") {
            // Marker membership is resolved with the binary marker
            // search, not Prisma contains: contains is a LIKE and
            // production rejects it with MySQL error 1267 when the
            // connection and column collations differ. See
            // lib/shared/marker-search.ts.
            if (paymentParam === "PENDING_VERIFICATION") {
                const ids = await findIdsByNotesMarker(
                    prisma,
                    "Order",
                    PAYMENT_PENDING_VERIFICATION_MARKER
                );
                paymentWhere = { id: { in: ids } };
            } else if (paymentParam === "PAID") {
                const ids = await findIdsByNotesMarker(
                    prisma,
                    "Order",
                    PAYMENT_PAID_MARKER
                );
                paymentWhere = {
                    OR: [{ paidAmount: { gt: 0 } }, { id: { in: ids } }],
                };
            } else if (paymentParam === "UNPAID") {
                const pendingIds = await findIdsByNotesMarker(
                    prisma,
                    "Order",
                    PAYMENT_PENDING_VERIFICATION_MARKER
                );
                paymentWhere = {
                    AND: [
                        {
                            OR: [
                                { paidAmount: null },
                                { paidAmount: { lte: 0 } },
                            ],
                        },
                        ...(pendingIds.length
                            ? [{ NOT: { id: { in: pendingIds } } }]
                            : []),
                    ],
                };
            } else {
                return jsonError(
                    "Invalid payment filter. Use PENDING_VERIFICATION, PAID, or UNPAID.",
                    400
                );
            }
        }
        const where = {
            ...(statusFilter ? { status: statusFilter as never } : {}),
            ...(paymentWhere ? { AND: [paymentWhere] } : {}),
            ...(search
                ? {
                      OR: [
                          { orderNumber: { contains: search } },
                          { shippingName: { contains: search } },
                          { shippingPhone: { contains: search } },
                          { user: { name: { contains: search } } },
                          { user: { email: { contains: search } } },
                      ],
                  }
                : {}),
        };
        const pendingVerificationCount = await countByNotesMarker(
            prisma,
            "Order",
            PAYMENT_PENDING_VERIFICATION_MARKER,
            { excludeStatus: "CANCELLED" }
        );
        const [orders, total, statusCounts] = await Promise.all([
            prisma.order.findMany({
                where: where as never,
                orderBy: { createdAt: 'desc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
                include: {
                    user: { select: { id: true, name: true, email: true } },
                    items: {
                        include: {
                            product: { select: { name: true, nameAr: true, image: true } }
                        }
                    }
                }
            }),
            prisma.order.count({ where: where as never }),
            prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) {
            countsByStatus[row.status] = row._count._all;
            allCount += row._count._all;
        }
        return listResponse(
            orders.map(withOrderPaymentStatus),
            total,
            pagination.params,
            {
                countsByStatus,
                allCount,
                pendingVerificationCount,
            }
        );
    } catch (error) {
        console.error("GET orders error:", error);
        return jsonError("Internal Server Error", 500);
    }
}


const ORDER_DETAIL_INCLUDE = {
    user: { select: { id: true, name: true, email: true } },
    items: {
        include: {
            product: { select: { name: true, nameAr: true, image: true } },
        },
    },
} as const;

/**
 * Verify or reject a claimed wallet/InstaPay transfer.
 * Verify: PAID, paidAmount becomes the claimed amount (full total,
 * or the 30 percent deposit), verification date marker, customer
 * notification. Repeating verify on an already verified order is
 * an idempotent no-op. Reject: back to unpaid PENDING payment, the
 * reference is cleared (kept only in the audit marker), customer
 * notified. The order itself is NOT cancelled automatically; it
 * stays an unpaid PENDING order under the usual cap and 72 hour
 * expiry, and an admin can still cancel it explicitly.
 * The conditional update (marker still present, still unpaid)
 * makes each action happen exactly once under concurrent repeats.
 */
async function paymentAction(
    req: Request,
    session: Parameters<typeof sessionUser>[0],
    id: string,
    action: "VERIFY_PAYMENT" | "REJECT_PAYMENT"
) {
    const existing = await prisma.order.findUnique({
        where: { id },
        select: {
            id: true,
            userId: true,
            status: true,
            total: true,
            paymentMethod: true,
            paymentType: true,
            paidAmount: true,
            transactionId: true,
            orderNumber: true,
            notes: true,
        },
    });
    if (!existing) return jsonError("Order not found", 404);
    const current = deriveOrderPaymentStatus(existing);
    const detail = async () => {
        const order = await prisma.order.findUnique({
            where: { id },
            include: ORDER_DETAIL_INCLUDE,
        });
        return order ? withOrderPaymentStatus(order) : null;
    };
    if (action === "VERIFY_PAYMENT" && current === "PAID") {
        return NextResponse.json(await detail());
    }
    if (
        action === "REJECT_PAYMENT" &&
        current === "UNPAID" &&
        hasPaymentRejection(existing)
    ) {
        return NextResponse.json(await detail());
    }
    const target = action === "VERIFY_PAYMENT" ? "PAID" : "UNPAID";
    if (current !== "PENDING_VERIFICATION" || !canTransition("orderPayment", current, target)) {
        return jsonError(
            `Payment is ${current}; only a payment awaiting verification can be ${action === "VERIFY_PAYMENT" ? "verified" : "rejected"}.`,
            409
        );
    }
    if (existing.status === "CANCELLED") {
        return jsonError(
            "This order is cancelled; its payment can no longer be verified or rejected.",
            409
        );
    }
    const nowIso = new Date().toISOString();
    const label = existing.orderNumber ?? existing.id.slice(-6).toUpperCase();
    const amount = claimedPaymentAmount(existing.total, existing.paymentType);
    try {
        await prisma.$transaction(async (tx) => {
            // Race guard, collation-proof: the pending marker must
            // still be on this exact order inside the transaction.
            const stillPending = await findIdByNotesMarker(
                tx,
                "Order",
                PAYMENT_PENDING_VERIFICATION_MARKER,
                { id }
            );
            if (!stillPending) throw new Error("PAYMENT_ACTION_CONFLICT");
            const changed = await tx.order.updateMany({
                where: {
                    id,
                    OR: [{ paidAmount: null }, { paidAmount: { lte: 0 } }],
                },
                data:
                    action === "VERIFY_PAYMENT"
                        ? {
                              paidAmount: amount,
                              notes: notesAfterPaymentVerified(existing.notes, nowIso),
                          }
                        : {
                              paidAmount: 0,
                              transactionId: null,
                              senderPhone: null,
                              notes: notesAfterPaymentRejected(
                                  existing.notes,
                                  nowIso,
                                  existing.transactionId
                              ),
                          },
            });
            if (changed.count !== 1) throw new Error("PAYMENT_ACTION_CONFLICT");
            await tx.notification.create({
                data: {
                    userId: existing.userId,
                    title:
                        action === "VERIFY_PAYMENT"
                            ? "تم تأكيد الدفع|Payment Verified"
                            : "تعذر تأكيد الدفع|Payment Not Verified",
                    message:
                        action === "VERIFY_PAYMENT"
                            ? `تم التحقق من دفعتك للطلب #${label} وتأكيدها بمبلغ ${amount} ج.م.|Your payment for order #${label} was verified and confirmed (${amount} EGP).`
                            : `تعذر التحقق من دفعة الطلب #${label}، فعاد الطلب إلى حالة غير مدفوع. تواصل مع الدعم أو أنشئ طلباً جديداً ببيانات تحويل صحيحة.|We could not verify the payment for order #${label}, so the order is unpaid again. Contact support or place a new order with the correct transfer details.`,
                    type: "ORDER",
                },
            });
        });
    } catch (error) {
        if (error instanceof Error && error.message === "PAYMENT_ACTION_CONFLICT") {
            // A concurrent admin action won. Verify repeats stay
            // idempotent; anything else is a plain conflict.
            const now = await detail();
            if (action === "VERIFY_PAYMENT" && now?.paymentStatus === "PAID") {
                return NextResponse.json(now);
            }
            return jsonError(
                "This payment was just changed by someone else. Refresh and try again.",
                409
            );
        }
        throw error;
    }
    await logBusinessActivity(sessionUser(session), {
        action: action === "VERIFY_PAYMENT" ? "ORDER_PAYMENT_VERIFY" : "ORDER_PAYMENT_REJECT",
        summary:
            action === "VERIFY_PAYMENT"
                ? `Verified payment for order ${label}, ${amount} EGP collected`
                : `Rejected payment for order ${label}, back to unpaid`,
        resourceType: "Order",
        resourceId: id,
        req,
    });
    return NextResponse.json(await detail());
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(
            req,
            z.object({
                id: requiredString(100, "Order id"),
                status: optionalString(50, "Status"),
                action: optionalString(50, "Action"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const id = parsed.data.id;
        if (parsed.data.action) {
            if (
                parsed.data.action !== "VERIFY_PAYMENT" &&
                parsed.data.action !== "REJECT_PAYMENT"
            ) {
                return jsonError(
                    "Invalid action. Use VERIFY_PAYMENT or REJECT_PAYMENT.",
                    400
                );
            }
            return paymentAction(req, session, id, parsed.data.action);
        }
        const status = parseStatus("order", parsed.data.status);
        if (!status) {
            return jsonError(
                "Invalid order status. Use PENDING, PROCESSING, SHIPPED, DELIVERED, or CANCELLED.",
                400
            );
        }
        const existing = await prisma.order.findUnique({
            where: { id },
            select: { id: true, status: true, total: true, paymentMethod: true, paidAmount: true, notes: true },
        });
        if (!existing) return jsonError("Order not found", 404);
        // Phase 1: terminal states are locked and illegal jumps are 409.
        // A same-status repeat is an idempotent no-op: no restock and no
        // duplicate notification, so cancelling twice restocks once.
        if (existing.status === status) {
            const current = await prisma.order.findUnique({
                where: { id },
                include: { user: { select: { name: true, email: true } } },
            });
            return NextResponse.json(
                current ? withOrderPaymentStatus(current) : current
            );
        }
        // An unverified transfer must be checked before the order
        // is prepared: moving past PENDING would also take it out
        // of the unpaid expiry that releases its stock.
        if (
            status === "PROCESSING" &&
            deriveOrderPaymentStatus(existing) === "PENDING_VERIFICATION"
        ) {
            return jsonError(
                "Verify or reject the pending payment before processing this order.",
                409
            );
        }
        if (!canTransition("order", existing.status, status)) {
            return jsonError(transitionError("order", existing.status, status), 409);
        }
        const orderStatus = status as "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";
        // Status, restock on cancel, and the customer notification commit
        // in one transaction. The conditional update (status still the
        // old value) makes side effects happen exactly once even under
        // concurrent repeats.
        const order = await prisma.$transaction(async (tx) => {
            const changed = await tx.order.updateMany({
                where: { id, status: existing.status },
                data: {
                    status: orderStatus,
                    // Cash on delivery is collected at delivery: only
                    // then does paidAmount become the full total.
                    ...(orderStatus === "DELIVERED" &&
                    existing.paymentMethod === "CASH_ON_DELIVERY"
                        ? { paidAmount: existing.total }
                        : {}),
                },
            });
            if (changed.count !== 1) throw new Error("ORDER_STATUS_CONFLICT");
            if (orderStatus === "CANCELLED") {
                const items = await tx.orderItem.findMany({
                    where: { orderId: id },
                    select: { productId: true, quantity: true },
                });
                for (const item of items) {
                    await tx.product.updateMany({
                        where: { id: item.productId },
                        data: { stock: { increment: item.quantity } },
                    });
                }
            }
            const updated = await tx.order.findUnique({
                where: { id },
                include: { user: { select: { name: true, email: true } } },
            });
            if (updated?.userId) {
                await tx.notification.create({
                    data: {
                        userId: updated.userId,
                        title: "Order Update",
                        message: `Your order #${updated.orderNumber ?? updated.id.slice(-6).toUpperCase()} is now ${orderStatus}.`,
                        type: "ORDER",
                    },
                });
            }
            return updated;
        });
        await logBusinessActivity(sessionUser(session), {
            action: "ORDER_STATUS",
            summary: `Order ${order?.orderNumber ?? id} ${existing.status} to ${orderStatus}`,
            resourceType: "Order",
            resourceId: id,
            req,
        });
        return NextResponse.json(
            order ? withOrderPaymentStatus(order) : order
        );
    } catch (error) {
        if (error instanceof Error && error.message === "ORDER_STATUS_CONFLICT") {
            return jsonError("Order status was just changed by someone else. Refresh and try again.", 409);
        }
        if (prismaErrorCode(error) === "P2025") return jsonError("Order not found", 404);
        console.error("PATCH order error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");
        if (!id) return jsonError("Missing id", 400);

        const existing = await prisma.order.findUnique({
            where: { id },
            select: { id: true, orderNumber: true },
        });
        if (!existing) return jsonError("Order not found", 404);

        // Phase 0 guard (C-01): a real order has items, and invoices may
        // reference it. Block with counts instead of an FK 500.
        const [items, invoices] = await Promise.all([
            prisma.orderItem.count({ where: { orderId: id } }),
            prisma.invoice.count({ where: { orderId: id } }),
        ]);
        const refs: ReferenceCount[] = [
            { one: "order item", many: "order items", count: items },
            { one: "invoice", many: "invoices", count: invoices },
        ];
        if (hasReferences(refs)) {
            return referenceConflict(
                "delete this order",
                refs,
                "Cancel this order instead to keep its history."
            );
        }

        await prisma.order.delete({ where: { id } });

        await logBusinessActivity(sessionUser(session), {
            action: "ORDER_DELETE",
            summary: `Deleted empty order ${existing.orderNumber ?? id}`,
            resourceType: "Order",
            resourceId: id,
            req,
        });

        return new NextResponse("Order deleted", { status: 200 });
    } catch (error) {
        const code = prismaErrorCode(error);
        if (code === "P2025") return jsonError("Order not found", 404);
        if (code === "P2003") {
            return jsonError(
                "Cannot delete this order because new records now reference it. Cancel this order instead.",
                409
            );
        }
        console.error("DELETE order error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
