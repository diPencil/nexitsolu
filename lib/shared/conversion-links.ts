/**
 * Phase 2 conversion links without a schema change.
 *
 * Quotation has no quotationRequestId and Invoice has no quotationId,
 * and adding foreign keys needs the Phase 4 migration gate. Until
 * then the link is a structured reference stored in the existing
 * notes field, for example:
 *
 *   [quotation-request:clx123] Converted from quotation request ...
 *   [quotation:clx456] Converted from quotation QTN-123
 *
 * The guards search for the exact marker, so converting the same
 * request or quotation twice is blocked even if its status was
 * changed by hand. Invoice to order uses the real Invoice.orderId
 * relation instead. These markers are internal references; document
 * totals and customer data never depend on them.
 */

export function quotationRequestMarker(requestId: string): string {
    return `[quotation-request:${requestId}]`;
}

export function quotationMarker(quotationId: string): string {
    return `[quotation:${quotationId}]`;
}

export function checkoutKeyMarker(key: string): string {
    return `[checkout-key:${key}]`;
}

/** Append a marker line to existing notes without losing them. */
export function withMarker(
    notes: string | null | undefined,
    marker: string,
    label: string
): string {
    const line = `${marker} ${label}`;
    const existing = typeof notes === "string" ? notes.trim() : "";
    if (existing.includes(marker)) return existing;
    return existing ? `${line}\n${existing}` : line;
}
