/**
 * Phase 1 money integrity for invoices and quotations.
 * The server recomputes every total from line items; browser-sent
 * amount and subtotal values are ignored. Tax is a percent (0 to 100),
 * discount is a money amount, matching the existing admin forms and
 * stored records. Negative or inconsistent money is rejected.
 */

export type DocumentLine = {
    description: string;
    price: number;
    quantity: number;
    productId?: string;
};

export type DocumentTotals = {
    items: DocumentLine[];
    subtotal: number;
    discount: number;
    tax: number;
    amount: number;
};

function round2(n: number): number {
    return Math.round(n * 100) / 100;
}

function moneyValue(value: unknown): number | null {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

type TotalsResult =
    | { ok: true; totals: DocumentTotals }
    | { ok: false; error: string };

/**
 * Validate line items, discount, and tax, then compute subtotal and
 * total on the server. Unknown item fields are dropped (allowlist).
 */
export function computeDocumentTotals(
    rawItems: unknown,
    rawDiscount: unknown,
    rawTax: unknown
): TotalsResult {
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
        return { ok: false, error: "At least one line item is required" };
    }
    const items: DocumentLine[] = [];
    for (const raw of rawItems) {
        if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
            return { ok: false, error: "Each line item must be an object" };
        }
        const line = raw as Record<string, unknown>;
        const description =
            typeof line.description === "string" ? line.description.trim() : "";
        if (!description) {
            return { ok: false, error: "Each line item needs a description" };
        }
        const price = moneyValue(line.price);
        if (price === null || price < 0) {
            return { ok: false, error: "Line item price must be a number of 0 or more" };
        }
        const quantity = moneyValue(line.quantity);
        if (quantity === null || quantity <= 0) {
            return { ok: false, error: "Line item quantity must be more than 0" };
        }
        const item: DocumentLine = { description, price: round2(price), quantity };
        if (typeof line.productId === "string" && line.productId.trim() !== "") {
            item.productId = line.productId.trim();
        }
        items.push(item);
    }
    const discount = rawDiscount === undefined || rawDiscount === null || rawDiscount === ""
        ? 0
        : moneyValue(rawDiscount);
    if (discount === null || discount < 0) {
        return { ok: false, error: "Discount must be a number of 0 or more" };
    }
    const tax = rawTax === undefined || rawTax === null || rawTax === ""
        ? 0
        : moneyValue(rawTax);
    if (tax === null || tax < 0 || tax > 100) {
        return { ok: false, error: "Tax must be a percent between 0 and 100" };
    }
    const subtotal = round2(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
    const taxAmount = round2((subtotal * tax) / 100);
    const amount = round2(subtotal + taxAmount - discount);
    if (amount < 0) {
        return {
            ok: false,
            error: "Discount cannot be larger than the subtotal plus tax",
        };
    }
    return {
        ok: true,
        totals: { items, subtotal, discount: round2(discount), tax, amount },
    };
}

/** Escape user and document text before interpolating into email HTML. */
export function escapeHtml(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
