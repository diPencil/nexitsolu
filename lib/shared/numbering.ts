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
 *   for that kind, from the latest issuance record and the
 *   greatest live number, without scanning whole tables (R3,
 *   B2-14). Issuance is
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

/**
 * The issuance ledger lives in ActivityLog, and every other
 * ActivityLog write in the project is best effort (recordActivity
 * never throws). Numbering was the one place where a missing or
 * drifted ActivityLog table (Prisma P2021 table does not exist,
 * P2022 column does not exist) failed the whole document
 * transaction, so checkout returned 500 for every payment method
 * while the rest of the site, which only reads Product and
 * ShippingZone or writes activity best effort, kept working.
 * The ledger is therefore fail-safe for exactly that schema
 * drift: numbering falls back to the greatest live number plus
 * the existence walk, and the unique constraint on the document
 * number remains the concurrency backstop. Any other database
 * error (deadlock, lock timeout, connection loss) still throws,
 * because the transaction itself is then in doubt. A statement
 * error of this kind does not abort a MySQL transaction, so
 * catching it inside the caller's transaction is safe.
 */
function isMissingLedgerSchema(error: unknown): boolean {
    const code =
        error && typeof error === "object" && "code" in error
            ? String((error as { code?: unknown }).code ?? "")
            : "";
    if (code === "P2021" || code === "P2022") return true;
    const message = error instanceof Error ? error.message : "";
    return /table .*doesn.t exist|unknown column/i.test(message);
}

function logLedgerUnavailable(kind: NumberKind, error: unknown): void {
    const code =
        error && typeof error === "object" && "code" in error
            ? String((error as { code?: unknown }).code ?? "")
            : "";
    console.error(
        `[numbering] ActivityLog issuance ledger unavailable for ${kind}` +
            (code ? ` (${code})` : "") +
            ", falling back to live numbers only. Check that the " +
            "ActivityLog table matches prisma/schema.prisma."
    );
}

function sequenceOf(prefix: string, value: string | null | undefined): number {
    if (!value) return 0;
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(value.trim());
    if (!match) return 0;
    const parsed = Number(match[1]);
    return Number.isSafeInteger(parsed) ? parsed : 0;
}

/**
 * R3 (B2-14): numbering no longer scans whole tables. The
 * candidate starts one above the highest of (a) the latest
 * issuance record for the kind and (b) the lexicographically
 * greatest live number, then walks upward with exact existence
 * checks until it finds a free number. Issuance rows have been
 * written for every number since Phase 3, including manual ones,
 * so the latest issuance is the high-water mark; the live check
 * covers pre-Phase-3 rows, and the existence walk covers
 * same-millisecond issuance ordering and manual numbers. The
 * unique constraint plus caller retry remains the concurrency
 * backstop. A sequence table is still the Phase 4 replacement.
 */
async function liveNumberExists(
    tx: Prisma.TransactionClient,
    kind: NumberKind,
    number: string
): Promise<boolean> {
    switch (kind) {
        case "order":
            return Boolean(await tx.order.findFirst({ where: { orderNumber: number }, select: { id: true } }));
        case "ticket":
            return Boolean(await tx.conversation.findFirst({ where: { ticketId: number }, select: { id: true } }));
        case "invoice":
            return Boolean(await tx.invoice.findFirst({ where: { invoiceNo: number }, select: { id: true } }));
        case "quotation":
            return Boolean(await tx.quotation.findFirst({ where: { quotationNo: number }, select: { id: true } }));
    }
}

const NUMBER_TABLE: Record<NumberKind, { table: string; column: string }> = {
    order: { table: "Order", column: "orderNumber" },
    ticket: { table: "Conversation", column: "ticketId" },
    invoice: { table: "Invoice", column: "invoiceNo" },
    quotation: { table: "Quotation", column: "quotationNo" },
};

/**
 * Greatest live number for the kind, as a binary range scan
 * instead of a Prisma startsWith. startsWith compiles to LIKE,
 * and production proved on 2026-12-19 that LIKE fails checkout
 * with MySQL error 1267 when the connection collation
 * (utf8mb4_bin) differs from the column collation
 * (utf8mb4_unicode_ci). Casting both sides to BINARY compares raw
 * bytes, so no collation pair can clash, and the half-open range
 * [prefix-, prefix.) is exactly the old startsWith set for the
 * ASCII document numbers this issues. Table and column names
 * come from the fixed map above, never from input, and the range
 * bounds are bound parameters.
 */
async function greatestLiveNumber(
    tx: Prisma.TransactionClient,
    kind: NumberKind,
    prefix: string
): Promise<string | null> {
    const { table, column } = NUMBER_TABLE[kind];
    const low = `${prefix}-`;
    const high =
        low.slice(0, -1) +
        String.fromCharCode(low.charCodeAt(low.length - 1) + 1);
    const rows = await tx.$queryRawUnsafe<Array<{ value: string | null }>>(
        `SELECT \`${column}\` AS value FROM \`${table}\` ` +
            `WHERE CAST(\`${column}\` AS BINARY) >= CAST(? AS BINARY) ` +
            `AND CAST(\`${column}\` AS BINARY) < CAST(? AS BINARY) ` +
            `ORDER BY CAST(\`${column}\` AS BINARY) DESC LIMIT 1`,
        low,
        high
    );
    return rows[0]?.value ?? null;
}

async function recordIssuance(
    tx: Prisma.TransactionClient,
    kind: NumberKind,
    number: string,
    actor?: { id?: string; email?: string | null; role?: string } | null
): Promise<void> {
    try {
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
    } catch (error) {
        if (!isMissingLedgerSchema(error)) throw error;
        logLedgerUnavailable(kind, error);
    }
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
    // Queries inside an interactive transaction run sequentially,
    // never in parallel: parallel queries on one transaction
    // client can exhaust a small connection pool on shared
    // hosting and stall the transaction until it times out.
    const greatestLive = await greatestLiveNumber(tx, kind, config.prefix);
    let latestIssuedId: string | null = null;
    try {
        const latestIssued = await tx.activityLog.findFirst({
            where: { action: NUMBER_ISSUED_ACTION, resourceType: kind },
            orderBy: [{ createdAt: "desc" }],
            select: { resourceId: true },
        });
        latestIssuedId = latestIssued?.resourceId ?? null;
    } catch (error) {
        if (!isMissingLedgerSchema(error)) throw error;
        logLedgerUnavailable(kind, error);
    }
    let candidate = Math.max(
        config.start,
        sequenceOf(config.prefix, greatestLive) + 1,
        sequenceOf(config.prefix, latestIssuedId) + 1
    );
    // Walk past any number already live or previously issued.
    // Bounded so a corrupt state fails loudly instead of looping.
    for (let step = 0; step < 10000; step++) {
        const number = `${config.prefix}-${String(candidate).padStart(4, "0")}`;
        const live = await liveNumberExists(tx, kind, number);
        const issued = live
            ? true
            : await numberWasIssued(tx, kind, number);
        if (!live && !issued) {
            await recordIssuance(tx, kind, number, actor);
            return number;
        }
        candidate += 1;
    }
    throw new Error(`Could not issue a ${kind} number`);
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
    try {
        const existing = await tx.activityLog.findFirst({
            where: {
                action: NUMBER_ISSUED_ACTION,
                resourceType: kind,
                resourceId: number,
            },
            select: { id: true },
        });
        return Boolean(existing);
    } catch (error) {
        if (!isMissingLedgerSchema(error)) throw error;
        logLedgerUnavailable(kind, error);
        return false;
    }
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
