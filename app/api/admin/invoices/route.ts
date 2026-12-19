import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    cleanString,
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api";
import { computeDocumentTotals } from "@/lib/shared/document-totals";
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
import { nullableString, optionalDate, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { issueNumber, numberWasIssued, recordManualNumber } from "@/lib/shared/numbering";
import { duplicateInvoiceWarning } from "@/lib/shared/revenue-dedupe";
import { findIdByNotesMarker } from "@/lib/shared/marker-search";

// Phase 1: PAID and CANCELLED invoices are locked. Correction happens
// through a new document, never by editing or deleting history.
const LOCKED = ["PAID", "CANCELLED"];
function lockedError(status: string) {
    return jsonError(
        `This invoice is ${status} and is locked. It cannot be edited or deleted. Create a new invoice to correct it.`,
        409
    );
}

/**
 * Phase 2 (C-10) invoice to order linking guard, using the real
 * Invoice.orderId relation: the order must exist, belong to the
 * same customer, not be cancelled, and not already carry another
 * non-cancelled invoice. That last rule is the double-billing
 * guard for manually linked order invoices.
 */
async function orderLinkError(
    orderId: string,
    userId: string,
    excludeInvoiceId?: string
): Promise<string | null> {
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        select: { id: true, userId: true, status: true, orderNumber: true },
    });
    if (!order) return "Order not found";
    if (order.userId !== userId) {
        return "This order belongs to a different customer. An invoice can only link to an order of the same customer.";
    }
    if (order.status === "CANCELLED") {
        return `Order ${order.orderNumber || order.id} is CANCELLED and cannot be invoiced.`;
    }
    const linked = await prisma.invoice.findFirst({
        where: {
            orderId,
            status: { not: "CANCELLED" },
            ...(excludeInvoiceId ? { id: { not: excludeInvoiceId } } : {}),
        },
        select: { invoiceNo: true, status: true },
    });
    if (linked) {
        return `Order ${order.orderNumber || order.id} is already invoiced as ${linked.invoiceNo} (${linked.status}). Linking another invoice would double-bill it. Cancel that invoice first if it must be re-issued.`;
    }
    return null;
}

function validFileUrl(value: unknown): string | null | undefined {
    if (value === undefined) return undefined;
    const url = cleanString(value);
    if (!url) return null;
    return /^https?:\/\//i.test(url) || url.startsWith("/") ? url : undefined;
}

const documentItemsSchema = z.array(z.record(z.string(), z.unknown())).max(500);
const invoiceCreateSchema = z.object({
    invoiceNo: optionalString(100, "Invoice number"),
    userId: requiredString(100, "Customer"),
    orderId: nullableString(100, "Order"),
    status: optionalString(50, "Status"),
    items: documentItemsSchema.optional(),
    discount: z.union([z.number(), z.string()]).optional(),
    tax: z.union([z.number(), z.string()]).optional(),
    notes: nullableString(10000, "Notes"),
    fileUrl: nullableString(2000, "Invoice file URL"),
    dueDate: optionalDate("Due date"),
});
const invoicePatchSchema = z.object({
    id: requiredString(100, "Invoice id"),
    status: optionalString(50, "Status"),
    items: documentItemsSchema.optional(),
    discount: z.union([z.number(), z.string()]).optional(),
    tax: z.union([z.number(), z.string()]).optional(),
    // Sent amount and subtotal are accepted only so the locked
    // document guard can see a money edit attempt; totals always
    // recompute from line items and these values are never stored.
    amount: z.unknown().optional(),
    subtotal: z.unknown().optional(),
    notes: nullableString(10000, "Notes"),
    fileUrl: nullableString(2000, "Invoice file URL"),
    dueDate: z
        .union([z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined) return undefined;
            if (value === null || value.trim() === "") return null;
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) {
                ctx.addIssue({ code: "custom", message: "Invalid due date" });
                return z.NEVER;
            }
            return date;
        }),
    orderId: nullableString(100, "Order"),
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
            const parsedStatus = parseStatus("invoice", statusParam);
            if (!parsedStatus) {
                return jsonError("Invalid invoice status filter. Use PENDING, PAID, or CANCELLED.", 400);
            }
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? {
                      OR: [
                          { invoiceNo: { contains: search } },
                          { user: { name: { contains: search } } },
                          { user: { email: { contains: search } } },
                      ],
                  }
                : {}),
        };
        const [invoices, total, statusCounts] = await Promise.all([
            prisma.invoice.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
                include: {
                    user: { select: { id: true, name: true, email: true, role: true } },
                    order: { select: { id: true, total: true, status: true, orderNumber: true, userId: true } },
                },
            }),
            prisma.invoice.count({ where }),
            prisma.invoice.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) {
            countsByStatus[row.status] = row._count._all;
            allCount += row._count._all;
        }
        return listResponse(invoices, total, pagination.params, {
            countsByStatus,
            allCount,
        });
    } catch (error) {
        console.error("GET invoices error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        // Phase 3: zod schema strips unknown fields. The invoice
        // number is optional: blank means the server issues the
        // next sequential number inside the transaction below.
        const parsed = await parseBody(req, invoiceCreateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const manualInvoiceNo = body.invoiceNo ?? null;
        const userId = body.userId;
        const status = body.status
            ? parseStatus("invoice", body.status)
            : "PENDING";
        if (!status) {
            return jsonError("Invalid invoice status. Use PENDING, PAID, or CANCELLED.", 400);
        }
        // Server recomputes totals from line items; sent amount and
        // subtotal are ignored (B-03).
        const computed = computeDocumentTotals(body.items, body.discount, body.tax);
        if (!computed.ok) return jsonError(computed.error, 400);
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        });
        if (!user) return jsonError("Customer not found", 404);
        const orderId = body.orderId ?? null;
        if (orderId) {
            const linkError = await orderLinkError(orderId, userId);
            if (linkError) {
                return jsonError(linkError, linkError === "Order not found" ? 404 : 409);
            }
        }
        const fileUrl = validFileUrl(body.fileUrl ?? undefined);
        if (body.fileUrl !== undefined && body.fileUrl !== null && fileUrl === undefined) {
            return jsonError("Invoice file URL must start with http://, https://, or /", 400);
        }
        const notesText = body.notes ?? null;
        const markerMatch = notesText?.match(/\[quotation:([^\]]+)\]/);
        if (markerMatch && status !== "CANCELLED") {
            const dupId = await findIdByNotesMarker(
                prisma,
                "Invoice",
                markerMatch[0],
                { excludeStatus: "CANCELLED" }
            );
            const dup = dupId
                ? await prisma.invoice.findUnique({
                      where: { id: dupId },
                      select: { invoiceNo: true },
                  })
                : null;
            if (dup) {
                return jsonError(
                    `That quotation was already invoiced as ${dup.invoiceNo}. Creating another invoice for it would double-bill the customer.`,
                    409
                );
            }
        }
        const dueDate = body.dueDate ?? null;
        // Numbering (C-04): server-issued sequential number, or a
        // manual number checked against prior issuance so a
        // deleted number is never reused. Collision on the unique
        // constraint retries the transaction with a fresh number.
        let invoice = null;
        let invoiceNo = manualInvoiceNo ?? "";
        for (let attempt = 0; attempt < 10 && !invoice; attempt++) {
            try {
                invoice = await prisma.$transaction(async (tx) => {
                    if (manualInvoiceNo) {
                        if (await numberWasIssued(tx, "invoice", manualInvoiceNo)) {
                            throw new Error("NUMBER_ALREADY_ISSUED");
                        }
                        invoiceNo = manualInvoiceNo;
                        await recordManualNumber(tx, "invoice", invoiceNo, auth.user);
                    } else {
                        invoiceNo = await issueNumber(tx, "invoice", auth.user);
                    }
                    const created = await tx.invoice.create({
                data: {
                    invoiceNo,
                    userId,
                    orderId: orderId || null,
                    amount: computed.totals.amount,
                    status,
                    notes: notesText,
                    fileUrl: fileUrl ?? null,
                    dueDate,
                    items: computed.totals.items,
                    subtotal: computed.totals.subtotal,
                    discount: computed.totals.discount,
                    tax: computed.totals.tax,
                },
            });
            await tx.notification.create({
                data: {
                    userId,
                    title: "New Invoice | فاتورة جديدة",
                    message: `You have received a new invoice #${invoiceNo} | لقد استلمت فاتورة جديدة برقم ${invoiceNo}`,
                    type: "INVOICE",
                },
            });
                    return created;
                });
            } catch (error) {
                if (error instanceof Error && error.message === "NUMBER_ALREADY_ISSUED") {
                    return jsonError(
                        "That invoice number was already issued before and cannot be reused. Leave the number blank to issue the next one.",
                        409
                    );
                }
                if (prismaErrorCode(error) === "P2002" && !manualInvoiceNo && attempt < 9) {
                    continue;
                }
                throw error;
            }
        }
        if (!invoice) return jsonError("Could not generate an invoice number", 500);
        await logBusinessActivity(sessionUser(session), {
            action: "INVOICE_CREATE",
            summary: `Created invoice #${invoiceNo} for user ${userId}`,
            resourceType: "Invoice",
            resourceId: invoice.id,
            req,
        });
        const warning =
            status === "PAID"
                ? await duplicateInvoiceWarning({
                      userId,
                      amount: computed.totals.amount,
                      orderId: orderId || null,
                  })
                : null;
        return NextResponse.json(warning ? { ...invoice, warning } : invoice);
    } catch (error) {
        if (prismaErrorCode(error) === "P2002") {
            return jsonError("An invoice with this number already exists", 409);
        }
        console.error("Invoice creation error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(req, invoicePatchSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const id = body.id;
        const existing = await prisma.invoice.findUnique({ where: { id } });
        if (!existing) return jsonError("Invoice not found", 404);

        // Allowlisted fields only; invoiceNo and userId never change here.
        const touchesMoney =
            body.items !== undefined ||
            body.discount !== undefined ||
            body.tax !== undefined ||
            body.amount !== undefined ||
            body.subtotal !== undefined;
        const touchesOther =
            body.notes !== undefined ||
            body.dueDate !== undefined ||
            body.fileUrl !== undefined ||
            body.orderId !== undefined;
        let status: string | undefined;
        if (body.status !== undefined && body.status !== "") {
            const parsedStatus = parseStatus("invoice", body.status);
            if (!parsedStatus) {
                return jsonError("Invalid invoice status. Use PENDING, PAID, or CANCELLED.", 400);
            }
            status = parsedStatus;
        }
        const statusOnlyNoop =
            status === existing.status && !touchesMoney && !touchesOther;
        if (LOCKED.includes(existing.status) && !statusOnlyNoop) {
            return lockedError(existing.status);
        }
        if (status && !canTransition("invoice", existing.status, status)) {
            return jsonError(transitionError("invoice", existing.status, status), 409);
        }
        if (statusOnlyNoop) return NextResponse.json(existing);

        const data: Record<string, unknown> = {};
        if (status) data.status = status;
        if (touchesMoney) {
            // Totals always recompute from line items: the sent items,
            // or the stored items when only discount or tax changed.
            const items = body.items !== undefined ? body.items : existing.items;
            const discount = body.discount !== undefined ? body.discount : existing.discount ?? 0;
            const tax = body.tax !== undefined ? body.tax : existing.tax ?? 0;
            const computed = computeDocumentTotals(items, discount, tax);
            if (!computed.ok) return jsonError(computed.error, 400);
            data.items = computed.totals.items;
            data.subtotal = computed.totals.subtotal;
            data.discount = computed.totals.discount;
            data.tax = computed.totals.tax;
            data.amount = computed.totals.amount;
        }
        if (body.notes !== undefined) {
            data.notes = body.notes;
        }
        if (body.fileUrl !== undefined) {
            const fileUrl = validFileUrl(body.fileUrl ?? undefined);
            if (fileUrl === undefined) {
                return jsonError("Invoice file URL must start with http://, https://, or /", 400);
            }
            data.fileUrl = fileUrl;
        }
        if (body.dueDate !== undefined) {
            data.dueDate = body.dueDate;
        }
        if (body.orderId !== undefined) {
            const orderId = body.orderId ?? null;
            if (orderId && orderId !== existing.orderId) {
                const linkError = await orderLinkError(orderId, existing.userId, id);
                if (linkError) {
                    return jsonError(linkError, linkError === "Order not found" ? 404 : 409);
                }
            }
            data.orderId = orderId;
        }
        const invoice = await prisma.invoice.update({ where: { id }, data: data as any });
        await logBusinessActivity(sessionUser(session), {
            action: "INVOICE_UPDATE",
            summary: `Updated invoice #${invoice.invoiceNo}${status ? ` (${status})` : ""}`,
            resourceType: "Invoice",
            resourceId: invoice.id,
            req,
        });
        return NextResponse.json(invoice);
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Invoice not found", 404);
        console.error("PATCH invoice error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const id = new URL(req.url).searchParams.get("id");
        if (!id) return jsonError("Missing id", 400);
        const existing = await prisma.invoice.findUnique({
            where: { id },
            select: { invoiceNo: true, status: true },
        });
        if (!existing) return jsonError("Invoice not found", 404);
        if (LOCKED.includes(existing.status)) return lockedError(existing.status);
        await prisma.invoice.delete({ where: { id } });
        await logBusinessActivity(sessionUser(session), {
            action: "INVOICE_DELETE",
            summary: `Deleted invoice #${existing.invoiceNo}`,
            resourceType: "Invoice",
            resourceId: id,
            req,
        });
        return new NextResponse("Invoice deleted", { status: 200 });
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Invoice not found", 404);
        console.error("DELETE invoice error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
