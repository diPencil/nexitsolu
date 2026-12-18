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
        const where = {
            ...(statusFilter ? { status: statusFilter as never } : {}),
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
        const [orders, total, statusCounts] = await Promise.all([
            prisma.order.findMany({
                where,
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
            prisma.order.count({ where }),
            prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) {
            countsByStatus[row.status] = row._count._all;
            allCount += row._count._all;
        }
        return listResponse(orders, total, pagination.params, {
            countsByStatus,
            allCount,
        });
    } catch (error) {
        console.error("GET orders error:", error);
        return jsonError("Internal Server Error", 500);
    }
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
            })
        );
        if (!parsed.ok) return parsed.response;
        const id = parsed.data.id;
        const status = parseStatus("order", parsed.data.status);
        if (!status) {
            return jsonError(
                "Invalid order status. Use PENDING, PROCESSING, SHIPPED, DELIVERED, or CANCELLED.",
                400
            );
        }
        const existing = await prisma.order.findUnique({
            where: { id },
            select: { id: true, status: true, total: true, paymentMethod: true, paidAmount: true },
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
            return NextResponse.json(current);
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
        return NextResponse.json(order);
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
