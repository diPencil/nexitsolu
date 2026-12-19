import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api";
import { computeDocumentTotals } from "@/lib/shared/document-totals";
import {
    quotationMarker,
    withMarker,
} from "@/lib/shared/conversion-links";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { optionalDate, parseBody, requiredString, z } from "@/lib/shared/validation";
import { issueNumber } from "@/lib/shared/numbering";
import { findIdByNotesMarker } from "@/lib/shared/marker-search";

/**
 * Phase 2 (C-10): convert an APPROVED quotation into an Invoice,
 * copying customer, line items, discount and tax, with totals
 * recomputed on the server. Invoice has no quotationId and adding
 * one needs the Phase 4 schema gate, so the link is the structured
 * marker [quotation:<id>] in the invoice notes.
 *
 * Double-billing guard: a non-cancelled invoice already carrying
 * the marker blocks a second conversion with 409. Cancelling that
 * invoice is the deliberate way to re-issue.
 */
export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(
            req,
            z.object({
                id: requiredString(100, "Quotation id"),
                dueDate: optionalDate("Due date"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const id = parsed.data.id;

        const quotation = await prisma.quotation.findUnique({ where: { id } });
        if (!quotation) return jsonError("Quotation not found", 404);
        if (quotation.status !== "APPROVED") {
            return jsonError(
                `Only an APPROVED quotation can be invoiced. This quotation is ${quotation.status}.`,
                409
            );
        }

        const marker = quotationMarker(id);
        const existingInvoiceId = await findIdByNotesMarker(
            prisma,
            "Invoice",
            marker,
            { excludeStatus: "CANCELLED" }
        );
        const existingInvoice = existingInvoiceId
            ? await prisma.invoice.findUnique({
                  where: { id: existingInvoiceId },
                  select: { id: true, invoiceNo: true, status: true },
              })
            : null;
        if (existingInvoice) {
            return jsonError(
                `Quotation ${quotation.quotationNo} was already invoiced as ${existingInvoice.invoiceNo} (${existingInvoice.status}). Invoicing it again would double-bill the customer. Cancel that invoice first if it must be re-issued.`,
                409
            );
        }

        const computed = computeDocumentTotals(
            quotation.items,
            quotation.discount ?? 0,
            quotation.tax ?? 0
        );
        if (!computed.ok) {
            return jsonError(
                `This quotation cannot be invoiced: ${computed.error}. Create a corrected quotation first.`,
                409
            );
        }
        const dueDate = parsed.data.dueDate ?? null;

        const notes = withMarker(
            quotation.notes,
            marker,
            `Converted from quotation ${quotation.quotationNo}.`
        );

        let invoice = null;
        for (let attempt = 0; attempt < 10 && !invoice; attempt++) {
            try {
                invoice = await prisma.$transaction(async (tx) => {
                    // Re-check inside the transaction so two admins
                    // converting at once cannot both bill.
                    const dup = await findIdByNotesMarker(
                        tx,
                        "Invoice",
                        marker,
                        { excludeStatus: "CANCELLED" }
                    );
                    if (dup) throw new Error("DOUBLE_BILLING");
                    const invoiceNo = await issueNumber(tx, "invoice", auth.user);
                    const created = await tx.invoice.create({
                        data: {
                            invoiceNo,
                            userId: quotation.userId,
                            amount: computed.totals.amount,
                            status: "PENDING",
                            notes,
                            dueDate,
                            items: computed.totals.items,
                            subtotal: computed.totals.subtotal,
                            discount: computed.totals.discount,
                            tax: computed.totals.tax,
                        },
                    });
                    await tx.notification.create({
                        data: {
                            userId: quotation.userId,
                            title: "فاتورة جديدة|New Invoice",
                            message: `لقد استلمت فاتورة جديدة برقم ${created.invoiceNo}|You have received a new invoice #${created.invoiceNo}`,
                            type: "INVOICE",
                        },
                    });
                    return created;
                });
            } catch (error) {
                if (error instanceof Error && error.message === "DOUBLE_BILLING") {
                    return jsonError(
                        `Quotation ${quotation.quotationNo} was just invoiced by someone else. Refresh the invoices list before retrying.`,
                        409
                    );
                }
                if (prismaErrorCode(error) === "P2002" && attempt < 9) continue;
                throw error;
            }
        }
        if (!invoice) return jsonError("Could not generate an invoice number", 500);

        await logBusinessActivity(sessionUser(session), {
            action: "QUOTATION_CONVERT_INVOICE",
            summary: `Converted quotation ${quotation.quotationNo} to invoice ${invoice.invoiceNo}, ${invoice.amount} EGP`,
            resourceType: "Invoice",
            resourceId: invoice.id,
            req,
        });
        return NextResponse.json({ invoice }, { status: 201 });
    } catch (error) {
        console.error("Convert quotation to invoice error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
