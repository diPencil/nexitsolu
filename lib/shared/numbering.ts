import type { Prisma } from "@prisma/client";

/**
 * Phase 3 (C-04): unique server numbering for orders, tickets,
 * invoices, and quotations, without a schema change.
 *
 * How it works:
 * - Each kind has a prefix and a starting sequence that continues
 *   the existing human-facing format (orders and tickets were
 *   NEX-1001 and up; invoices INV-, quotations QTN-).
 * - The next number is one above the highest sequence ever seen
 *   for that kind, looking at both the live table and the
 *   issuance records in the existing activity log. Issuance is
 *   recorded inside the same transaction that creates the
 *   document, so deleting the document later cannot make its
 *   number available again: the issuance record survives.
 * - The existing unique constraints on orderNumber, ticketId,
 *   invoiceNo, and quotationNo are the concurrency backstop.
 *   Callers retry the transaction on P2002, and the recomputed
 *   candidate moves past the winner, so rapid concurrent creates
 *   each land on a distinct number.
 * - A manually supplied invoice or quotation number is checked
 *   against prior issuance too, so a deleted manual number
 *   cannot be reissued by hand either. Numbers deleted before
 *   this phase left no issuance record; that history cannot be
 *   recovered without the Phase 4 sequence table, which remains
 *   the documented long-term replacement for this mechanism.
 */

export type NumberKind = "order" | "ticket" | "invoice" | "quotation";

const NUMBER_CONFIG: Record<
    NumberKind,
    { prefix: string; start: number; label: string }
> = {
    order: { prefix: "NEX", start: 1001, label: "Order" },
    ticket: { prefix: "NEX", start: 1001, label: "Ticket" },
    invoice: { prefix: "INV", start: 1001, label: "Invoice" },
    quotation: { prefix: "QTN", start: 1001, label: "Quotation" },
};

export const NUMBER_ISSUED_ACTION = "NUMBER_ISSUED";

function sequenceOf(prefix: string, value: string | null | undefined): number {
    if (!value) return 0;
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(value.trim());
    if (!match) return 0;
    const parsed = Number(match[1]);
    return Number.isSafeInteger(parsed) ? parsed : 0;
}

async function existingNumbers(
    tx: Prisma.TransactionClient,
    kind: NumberKind
): Promise<string[]> {
    switch (kind) {
        case "order": {
            const rows = await tx.order.findMany({
                where: { orderNumber: { startsWith: "NEX-" } },
                select: { orderNumber: true },
            });
            return rows
                .map((row) => row.orderNumber)
                .filter((value): value is string => Boolean(value));
        }
        case "ticket": {
            const rows = await tx.conversation.findMany({
                where: { ticketId: { startsWith: "NEX-" } },
                select: { ticketId: true },
            });
            return rows.map((row) => row.ticketId);
        }
        case "invoice": {
            const rows = await tx.invoice.findMany({
                where: { invoiceNo: { startsWith: "INV-" } },
                select: { invoiceNo: true },
            });
            return rows.map((row) => row.invoiceNo);
        }
        case "quotation": {
            const rows = await tx.quotation.findMany({
                where: { quotationNo: { startsWith: "QTN-" } },
                select: { quotationNo: true },
            });
            return rows.map((row) => row.quotationNo);
        }
    }
}

async function issuedNumbers(
    tx: Prisma.TransactionClient,
    kind: NumberKind
): Promise<string[]> {
    const rows = await tx.activityLog.findMany({
        where: { action: NUMBER_ISSUED_ACTION, resourceType: kind },
        select: { resourceId: true },
    });
    return rows
        .map((row) => row.resourceId)
        .filter((value): value is string => Boolean(value));
}

async function recordIssuance(
    tx: Prisma.TransactionClient,
    kind: NumberKind,
    number: string,
    actor?: { id?: string; email?: string | null; role?: string } | null
): Promise<void> {
    await tx.activityLog.create({
        data: {
            userId: actor?.id ?? undefined,
            userEmail: actor?.email ?? undefined,
            userRole: actor?.role ?? undefined,
            action: NUMBER_ISSUED_ACTION,
            category: "system",
            summary: `Issued ${NUMBER_CONFIG[kind].label.toLowerCase()} number ${number}`,
            resourceType: kind,
            resourceId: number,
            metadata: { kind, number },
        },
    });
}

/**
 * Issue the next sequential number for a kind, inside the
 * caller's transaction. The caller creates the document with the
 * returned number in the same transaction and retries the whole
 * transaction on a P2002 unique violation.
 */
export async function issueNumber(
    tx: Prisma.TransactionClient,
    kind: NumberKind,
    actor?: { id?: string; email?: string | null; role?: string } | null
): Promise<string> {
    const config = NUMBER_CONFIG[kind];
    const [live, issued] = await Promise.all([
        existingNumbers(tx, kind),
        issuedNumbers(tx, kind),
    ]);
    let highest = config.start - 1;
    for (const value of [...live, ...issued]) {
        highest = Math.max(highest, sequenceOf(config.prefix, value));
    }
    const number = `${config.prefix}-${String(highest + 1).padStart(4, "0")}`;
    await recordIssuance(tx, kind, number, actor);
    return number;
}

/**
 * True when a manually supplied number was already issued (and
 * possibly deleted since), so it must not be reused.
 */
export async function numberWasIssued(
    tx: Prisma.TransactionClient,
    kind: NumberKind,
    number: string
): Promise<boolean> {
    const existing = await tx.activityLog.findFirst({
        where: {
            action: NUMBER_ISSUED_ACTION,
            resourceType: kind,
            resourceId: number,
        },
        select: { id: true },
    });
    return Boolean(existing);
}

/** Record a manually supplied number as issued, in the caller's transaction. */
export async function recordManualNumber(
    tx: Prisma.TransactionClient,
    kind: NumberKind,
    number: string,
    actor?: { id?: string; email?: string | null; role?: string } | null
): Promise<void> {
    await recordIssuance(tx, kind, number, actor);
}
