import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import {
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api";
import {
    canTransition,
    parseStatus,
    transitionError,
} from "@/lib/shared/status-transitions";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { nullableString, optionalNumber, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";

const PURCHASE_STATUSES = ["PENDING", "COMPLETED", "CANCELLED"] as const;
const PAYMENT_STATUSES = ["PAID", "UNPAID"] as const;

const purchaseCreateSchema = z.object({
    supplierId: requiredString(100, "Supplier"),
    productId: requiredString(100, "Product"),
    quantity: optionalNumber("Quantity"),
    unitPrice: optionalNumber("Unit price"),
    status: optionalString(50, "Status"),
    paymentStatus: optionalString(50, "Payment status"),
    paymentMethod: nullableString(100, "Payment method"),
    transactionRef: nullableString(200, "Transaction reference"),
    amountPaid: optionalNumber("Amount paid"),
});
const purchasePatchSchema = z.object({
    id: requiredString(100, "Purchase id"),
    status: optionalString(50, "Status"),
    paymentStatus: optionalString(50, "Payment status"),
    paymentMethod: nullableString(100, "Payment method"),
    transactionRef: nullableString(200, "Transaction reference"),
    amountPaid: optionalNumber("Amount paid"),
});

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const statusParam = searchParams.get("status");
        let statusFilter: string | undefined;
        if (statusParam && statusParam !== "ALL") {
            const parsedStatus = parseStatus("purchase", statusParam);
            if (!parsedStatus) {
                return jsonError("Invalid purchase status filter. Use PENDING, COMPLETED, or CANCELLED.", 400);
            }
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? {
                      OR: [
                          { supplier: { name: { contains: search } } },
                          { product: { name: { contains: search } } },
                          { product: { nameAr: { contains: search } } },
                      ],
                  }
                : {}),
        };
        const [purchases, total, totals, bySupplier] = await Promise.all([
            prisma.purchase.findMany({
                where,
                include: {
                    supplier: { select: { name: true } },
                    product: { select: { name: true, nameAr: true } }
                },
                orderBy: { createdAt: 'desc' },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.purchase.count({ where }),
            // Whole-list money summary for the dashboard cards,
            // computed over every purchase, not just this page.
            prisma.purchase.aggregate({
                where: { status: { not: "CANCELLED" } },
                _sum: { totalPrice: true, amountPaid: true },
            }),
            prisma.purchase.groupBy({
                by: ["supplierId"],
                _sum: { totalPrice: true },
                _count: { _all: true },
            }),
        ]);
        const supplierRows = await prisma.supplier.findMany({
            where: { id: { in: bySupplier.map((row) => row.supplierId) } },
            select: { id: true, name: true },
        });
        const supplierName = new Map(supplierRows.map((row) => [row.id, row.name]));
        return listResponse(purchases, total, pagination.params, {
            totalValue: Math.round((totals._sum.totalPrice ?? 0) * 100) / 100,
            // Still owed to suppliers across the whole ledger.
            unpaidRemaining: Math.round(Math.max(0, (totals._sum.totalPrice ?? 0) - (totals._sum.amountPaid ?? 0)) * 100) / 100,
            bySupplier: bySupplier.map((row) => ({
                supplierId: row.supplierId,
                name: supplierName.get(row.supplierId) ?? "Unknown",
                total: Math.round((row._sum.totalPrice ?? 0) * 100) / 100,
                count: row._count._all,
            })),
        });
    } catch (error) {
        console.error("GET purchases error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(req, purchaseCreateSchema);
        if (!parsed.ok) return parsed.response;
        const data = parsed.data;
        const supplierId = data.supplierId;
        const productId = data.productId;

        // Phase 0 guard (B-04): a negative quantity used to decrement
        // stock through the increment, and a negative price stored a
        // negative total. Quantity is a positive whole number and the
        // unit price may be 0 but never negative.
        const quantity = data.quantity ?? null;
        if (quantity === null || !Number.isInteger(quantity) || quantity <= 0) {
            return jsonError("Quantity must be a positive whole number", 400);
        }
        const unitPrice = data.unitPrice ?? null;
        if (unitPrice === null || unitPrice < 0) {
            return jsonError("Unit price must be a number of 0 or more", 400);
        }

        let status: (typeof PURCHASE_STATUSES)[number] = "COMPLETED";
        if (data.status !== undefined && data.status !== null && data.status !== "") {
            const normalized = data.status?.toUpperCase();
            if (!normalized || !(PURCHASE_STATUSES as readonly string[]).includes(normalized)) {
                return jsonError(
                    "Invalid purchase status. Use PENDING, COMPLETED, or CANCELLED.",
                    400
                );
            }
            status = normalized as (typeof PURCHASE_STATUSES)[number];
        }
        let paymentStatus: (typeof PAYMENT_STATUSES)[number] = "UNPAID";
        if (
            data.paymentStatus !== undefined &&
            data.paymentStatus !== null &&
            data.paymentStatus !== ""
        ) {
            const normalized = data.paymentStatus?.toUpperCase();
            if (!normalized || !(PAYMENT_STATUSES as readonly string[]).includes(normalized)) {
                return jsonError("Invalid payment status. Use PAID or UNPAID.", 400);
            }
            paymentStatus = normalized as (typeof PAYMENT_STATUSES)[number];
        }
        const isPaid = paymentStatus === "PAID";

        let amountPaid = 0;
        if (isPaid && data.amountPaid !== undefined) {
            const parsedAmount = data.amountPaid ?? null;
            if (parsedAmount === null || parsedAmount < 0) {
                return jsonError("Amount paid must be a number of 0 or more", 400);
            }
            amountPaid = parsedAmount;
        }
        const paymentMethod = data.paymentMethod ?? null;
        const transactionRef = data.transactionRef ?? null;
        if (isPaid && !transactionRef) {
            return jsonError(
                "Transaction / reference is required when marking as paid",
                400
            );
        }

        const [supplier, product] = await Promise.all([
            prisma.supplier.findUnique({
                where: { id: supplierId },
                select: { name: true },
            }),
            prisma.product.findUnique({
                where: { id: productId },
                select: { name: true },
            }),
        ]);
        if (!supplier) return jsonError("Supplier not found", 404);
        if (!product) return jsonError("Product not found", 404);

        const totalPrice = Math.round(quantity * unitPrice * 100) / 100;
        // Phase 1 (A-59): PAID cannot mean zero paid or overpaid.
        if (amountPaid > totalPrice + 0.02) {
            return jsonError("Amount paid cannot be more than the purchase total", 400);
        }
        if (isPaid && totalPrice > 0 && amountPaid <= 0) {
            return jsonError(
                "A purchase marked PAID needs an amount paid above 0. Use UNPAID until a payment is made.",
                400
            );
        }
        const amountRemaining = Math.max(0, Math.round((totalPrice - amountPaid) * 100) / 100);

        // Transaction to ensure both purchase is recorded and stock is updated
        const result = await prisma.$transaction(async (tx) => {
            const purchase = await tx.purchase.create({
                data: {
                    supplierId,
                    productId,
                    quantity,
                    unitPrice,
                    totalPrice,
                    status,
                    paymentStatus,
                    paymentMethod: isPaid ? paymentMethod : null,
                    transactionRef: isPaid ? transactionRef : null,
                    amountPaid,
                    amountRemaining,
                }
            });

            // Increment product stock only for a completed purchase.
            if (status === "COMPLETED") {
                await tx.product.update({
                    where: { id: productId },
                    data: {
                        stock: { increment: quantity }
                    }
                });
            }

            return purchase;
        });

        await logBusinessActivity(sessionUser(session), {
            action: "PURCHASE_RECORD",
            summary: `Supply: ${quantity} x ${product.name} from ${supplier.name}`,
            resourceType: "Purchase",
            resourceId: result.id,
            req,
        });

        return NextResponse.json(result);
    } catch (error) {
        const code = prismaErrorCode(error);
        if (code === "P2025" || code === "P2003") {
            return jsonError("Supplier or product not found", 404);
        }
        console.error("POST purchase error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

// Phase 1 (A-59): record a later payment or complete a pending
// purchase. Payment fields are corrected as absolute values with the
// remaining amount recomputed; stock moves only on PENDING to
// COMPLETED, exactly once through the conditional status update.
export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(req, purchasePatchSchema);
        if (!parsed.ok) return parsed.response;
        const data = parsed.data;
        const id = data.id;
        const existing = await prisma.purchase.findUnique({ where: { id } });
        if (!existing) return jsonError("Purchase not found", 404);

        let status: string | undefined;
        if (data.status !== undefined && data.status !== "") {
            const parsedStatus = parseStatus("purchase", data.status);
            if (!parsedStatus) {
                return jsonError("Invalid purchase status. Use PENDING, COMPLETED, or CANCELLED.", 400);
            }
            if (!canTransition("purchase", existing.status, parsedStatus)) {
                return jsonError(transitionError("purchase", existing.status, parsedStatus), 409);
            }
            status = parsedStatus;
        }
        let paymentStatus = existing.paymentStatus;
        if (data.paymentStatus !== undefined && data.paymentStatus !== "") {
            const normalized = data.paymentStatus?.toUpperCase();
            if (!normalized || !(PAYMENT_STATUSES as readonly string[]).includes(normalized)) {
                return jsonError("Invalid payment status. Use PAID or UNPAID.", 400);
            }
            paymentStatus = normalized;
        }
        let amountPaid = existing.amountPaid;
        if (data.amountPaid !== undefined) {
            const parsedAmount = data.amountPaid ?? null;
            if (parsedAmount === null || parsedAmount < 0) {
                return jsonError("Amount paid must be a number of 0 or more", 400);
            }
            amountPaid = parsedAmount;
        }
        if (paymentStatus === "UNPAID") amountPaid = 0;
        if (amountPaid > existing.totalPrice + 0.02) {
            return jsonError("Amount paid cannot be more than the purchase total", 400);
        }
        if (paymentStatus === "PAID" && existing.totalPrice > 0 && amountPaid <= 0) {
            return jsonError(
                "A purchase marked PAID needs an amount paid above 0. Use UNPAID until a payment is made.",
                400
            );
        }
        const transactionRef =
            data.transactionRef !== undefined
                ? data.transactionRef
                : existing.transactionRef;
        if (paymentStatus === "PAID" && !transactionRef) {
            return jsonError("Transaction / reference is required when marking as paid", 400);
        }
        const paymentMethod =
            data.paymentMethod !== undefined
                ? data.paymentMethod
                : existing.paymentMethod;
        const amountRemaining = Math.max(
            0,
            Math.round((existing.totalPrice - amountPaid) * 100) / 100
        );
        const updated = await prisma.$transaction(async (tx) => {
            if (status && status !== existing.status) {
                const changed = await tx.purchase.updateMany({
                    where: { id, status: existing.status },
                    data: { status },
                });
                if (changed.count !== 1) throw new Error("PURCHASE_STATUS_CONFLICT");
                if (existing.status === "PENDING" && status === "COMPLETED") {
                    await tx.product.update({
                        where: { id: existing.productId },
                        data: { stock: { increment: existing.quantity } },
                    });
                }
            }
            return tx.purchase.update({
                where: { id },
                data: {
                    paymentStatus,
                    amountPaid,
                    amountRemaining,
                    paymentMethod: paymentStatus === "PAID" ? paymentMethod : null,
                    transactionRef: paymentStatus === "PAID" ? transactionRef : null,
                },
            });
        });
        await logBusinessActivity(sessionUser(session), {
            action: "PURCHASE_UPDATE",
            summary: `Updated purchase ${id}: ${updated.status}, ${updated.paymentStatus}, paid ${updated.amountPaid}`,
            resourceType: "Purchase",
            resourceId: id,
            req,
        });
        return NextResponse.json(updated);
    } catch (error) {
        if (error instanceof Error && error.message === "PURCHASE_STATUS_CONFLICT") {
            return jsonError("Purchase status was just changed by someone else. Refresh and try again.", 409);
        }
        if (prismaErrorCode(error) === "P2025") return jsonError("Purchase not found", 404);
        console.error("PATCH purchase error:", error);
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

        const existing = await prisma.purchase.findUnique({
            where: { id },
            include: {
                supplier: { select: { name: true } },
                product: { select: { name: true, stock: true } },
            },
        });
        if (!existing) return jsonError("Purchase not found", 404);

        // Phase 0 guard (B-04): deleting a COMPLETED purchase reverses
        // the stock increment in the same transaction, so inventory
        // cannot keep phantom units. The delete is blocked with 409
        // when the product is gone or reversing would drive stock
        // negative, which means units from this purchase were sold.
        // A purchase that never completed never added stock, so its
        // delete changes no stock.
        const reversesStock = existing.status === "COMPLETED";
        if (reversesStock) {
            if (!existing.product) {
                return jsonError(
                    "Cannot delete this purchase because its product no longer exists, so stock cannot be reversed.",
                    409
                );
            }
            if (existing.product.stock < existing.quantity) {
                return jsonError(
                    `Cannot delete this purchase because reversing it would make stock negative: current stock is ${existing.product.stock} and this purchase added ${existing.quantity}. Adjust stock first, or keep the purchase record.`,
                    409
                );
            }
        }

        await prisma.$transaction(async (tx) => {
            if (reversesStock) {
                // Conditional decrement: the stock check and the update
                // are one statement, so a concurrent sale cannot slip
                // between them and drive stock negative.
                const updated = await tx.product.updateMany({
                    where: {
                        id: existing.productId,
                        stock: { gte: existing.quantity },
                    },
                    data: { stock: { decrement: existing.quantity } },
                });
                if (updated.count !== 1) {
                    throw new Error("PURCHASE_STOCK_REVERSAL_BLOCKED");
                }
            }
            await tx.purchase.delete({ where: { id } });
        });

        await logBusinessActivity(sessionUser(session), {
            action: "PURCHASE_DELETE",
            summary: reversesStock
                ? `Deleted purchase: ${existing.product.name} / ${existing.supplier.name}, stock reduced by ${existing.quantity}`
                : `Deleted purchase: ${existing.product.name} / ${existing.supplier.name}, no stock change`,
            resourceType: "Purchase",
            resourceId: id,
            req,
        });

        return new NextResponse("Purchase record deleted", { status: 200 });
    } catch (error) {
        if (error instanceof Error && error.message === "PURCHASE_STOCK_REVERSAL_BLOCKED") {
            return jsonError(
                "Cannot delete this purchase because reversing it would make stock negative. Adjust stock first, or keep the purchase record.",
                409
            );
        }
        if (prismaErrorCode(error) === "P2025") {
            return jsonError("Purchase not found", 404);
        }
        console.error("DELETE purchase error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
