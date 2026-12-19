/**
 * Wallet / InstaPay payment verification without a schema change.
 *
 * Order has no paymentStatus column (adding one is owner-gated
 * Phase 4), so the payment state is a structured marker in the
 * existing notes field, the same pattern as the checkout-key and
 * conversion-link markers:
 *
 *   [payment-status:PENDING_VERIFICATION]  transfer claimed, not checked
 *   [payment-status:PAID]                  admin verified the transfer
 *   [payment-verified:<iso date>]          when it was verified
 *   [payment-status:UNPAID]                admin rejected the transfer
 *   [payment-rejected:<iso date>:<ref>]    when, and which reference
 *
 * Money honesty: a transfer order is created with paidAmount 0.
 * Nothing is collected, and collected revenue (which sums
 * paidAmount) excludes it, until an admin verifies the reference
 * and paidAmount becomes the claimed amount: the full total for a
 * FULL payment, the 30 percent deposit for a DEPOSIT payment.
 * Until then the order is an ordinary unpaid PENDING order, so the
 * open-unpaid cap and the 72 hour unpaid expiry in order-stock
 * apply to it unchanged. Cash on delivery is untouched: still
 * paidAmount 0 until delivery.
 */

export type OrderPaymentStatus = "UNPAID" | "PENDING_VERIFICATION" | "PAID";

export const PAYMENT_PENDING_VERIFICATION_MARKER =
    "[payment-status:PENDING_VERIFICATION]";
export const PAYMENT_PAID_MARKER = "[payment-status:PAID]";
export const PAYMENT_UNPAID_MARKER = "[payment-status:UNPAID]";

export const TRANSFER_PAYMENT_METHODS = ["EWALLET", "INSTAPAY"] as const;

export function isTransferPaymentMethod(
    method: string | null | undefined
): boolean {
    return method === "EWALLET" || method === "INSTAPAY";
}

/** Amount the customer claims to have transferred for this order. */
export function claimedPaymentAmount(
    total: number,
    paymentType: string | null | undefined
): number {
    const amount =
        paymentType === "DEPOSIT" ? (total * 30) / 100 : total;
    return Math.round(amount * 100) / 100;
}

type PaymentFields = {
    notes?: string | null;
    paidAmount?: number | null;
    paymentMethod?: string | null;
};

/**
 * Derived payment status. The marker wins; a positive paidAmount
 * with no marker is a legacy order paid before verification
 * existed (or cash collected on delivery), so it reads PAID.
 */
export function deriveOrderPaymentStatus(
    order: PaymentFields
): OrderPaymentStatus {
    const notes = order.notes ?? "";
    if (notes.includes(PAYMENT_PENDING_VERIFICATION_MARKER)) {
        return "PENDING_VERIFICATION";
    }
    if (notes.includes(PAYMENT_PAID_MARKER)) return "PAID";
    if ((order.paidAmount ?? 0) > 0) return "PAID";
    return "UNPAID";
}

/** ISO date the transfer was verified, when the marker carries one. */
export function paymentVerifiedAt(
    order: PaymentFields
): string | null {
    const match = (order.notes ?? "").match(
        /\[payment-verified:([^\]]+)\]/
    );
    return match ? match[1] : null;
}

/** Attach the derived paymentStatus to an order for API responses. */
export function withOrderPaymentStatus<T extends PaymentFields>(
    order: T
): T & { paymentStatus: OrderPaymentStatus; paymentVerifiedAt: string | null } {
    return {
        ...order,
        paymentStatus: deriveOrderPaymentStatus(order),
        paymentVerifiedAt: paymentVerifiedAt(order),
    };
}

function replacePaymentMarker(
    notes: string | null | undefined,
    marker: string,
    auditMarker: string
): string {
    const existing = (notes ?? "")
        .replace(PAYMENT_PENDING_VERIFICATION_MARKER, marker)
        .trim();
    const base = existing.includes(marker)
        ? existing
        : existing
          ? `${marker} ${existing}`
          : marker;
    return base.includes(auditMarker) ? base : `${base} ${auditMarker}`;
}

export function notesWithPendingVerification(
    notes: string | null | undefined
): string {
    const existing = (notes ?? "").trim();
    if (existing.includes(PAYMENT_PENDING_VERIFICATION_MARKER)) {
        return existing;
    }
    return existing
        ? `${existing} ${PAYMENT_PENDING_VERIFICATION_MARKER}`
        : PAYMENT_PENDING_VERIFICATION_MARKER;
}

export function notesAfterPaymentVerified(
    notes: string | null | undefined,
    verifiedAtIso: string
): string {
    return replacePaymentMarker(
        notes,
        PAYMENT_PAID_MARKER,
        `[payment-verified:${verifiedAtIso}]`
    );
}

export function notesAfterPaymentRejected(
    notes: string | null | undefined,
    rejectedAtIso: string,
    transactionId: string | null | undefined
): string {
    const ref = (transactionId ?? "").trim();
    return replacePaymentMarker(
        notes,
        PAYMENT_UNPAID_MARKER,
        ref
            ? `[payment-rejected:${rejectedAtIso}:${ref}]`
            : `[payment-rejected:${rejectedAtIso}]`
    );
}

export function hasPaymentRejection(order: PaymentFields): boolean {
    return (order.notes ?? "").includes("[payment-rejected:");
}
