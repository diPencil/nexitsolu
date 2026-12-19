/**
 * Phase 1 status integrity: one allowlist and transition table per entity.
 * Server routes enforce these tables; the admin UI mirrors the order table
 * so illegal jumps are not offered. A same-status write is an idempotent
 * no-op (no side effects, no duplicate notification), never a transition.
 * Terminal states have no outgoing transitions, except subscription
 * reactivation, which is only allowed with a positive duration that sets
 * a new end date (enforced in the subscriptions route).
 */

export const STATUS_TRANSITIONS = {
    order: {
        PENDING: ["PROCESSING", "CANCELLED"],
        PROCESSING: ["SHIPPED", "CANCELLED"],
        SHIPPED: ["DELIVERED"],
        DELIVERED: [],
        CANCELLED: [],
    },
    invoice: {
        PENDING: ["PAID", "CANCELLED"],
        PAID: [],
        CANCELLED: [],
    },
    // Derived order payment status (lib/shared/order-payment.ts).
    // A claimed wallet/InstaPay transfer waits for admin checking;
    // verification collects it, rejection returns it to unpaid.
    // PAID is final here: refunds are a separate correction flow.
    orderPayment: {
        UNPAID: ["PENDING_VERIFICATION"],
        PENDING_VERIFICATION: ["PAID", "UNPAID"],
        PAID: [],
    },
    quotation: {
        PENDING: ["SENT", "APPROVED", "REJECTED", "EXPIRED"],
        SENT: ["APPROVED", "REJECTED", "EXPIRED"],
        APPROVED: [],
        REJECTED: [],
        EXPIRED: [],
    },
    subscription: {
        ACTIVE: ["ENDED"],
        ENDED: ["ACTIVE"],
    },
    purchase: {
        PENDING: ["COMPLETED", "CANCELLED"],
        COMPLETED: [],
        CANCELLED: [],
    },
    review: {
        PENDING: ["APPROVED", "HIDDEN", "TRASHED"],
        APPROVED: ["HIDDEN", "TRASHED"],
        HIDDEN: ["APPROVED", "TRASHED"],
        TRASHED: ["APPROVED", "HIDDEN"],
    },
    contactMessage: {
        UNREAD: ["READ", "REPLIED"],
        READ: ["REPLIED", "UNREAD"],
        REPLIED: [],
    },
    techSupport: {
        PENDING: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
        IN_PROGRESS: ["PENDING", "RESOLVED", "CLOSED"],
        RESOLVED: ["IN_PROGRESS", "CLOSED"],
        CLOSED: [],
    },
    managedIt: {
        PENDING: ["IN_REVIEW", "ACCEPTED", "REJECTED"],
        IN_REVIEW: ["PENDING", "ACCEPTED", "REJECTED"],
        ACCEPTED: [],
        REJECTED: [],
    },
    quotationRequest: {
        PENDING: ["REVIEWED", "QUOTED", "CONVERTED", "CLOSED"],
        REVIEWED: ["PENDING", "QUOTED", "CONVERTED", "CLOSED"],
        QUOTED: ["REVIEWED", "CONVERTED", "CLOSED"],
        CONVERTED: [],
        CLOSED: ["PENDING", "REVIEWED"],
    },
    conversation: {
        OPEN: ["CLOSED"],
        CLOSED: [],
    },
} as const;

export type StatusEntity = keyof typeof STATUS_TRANSITIONS;

export function allowedStatuses(entity: StatusEntity): string[] {
    return Object.keys(STATUS_TRANSITIONS[entity]);
}

/** Normalized status when it is in the entity allowlist, else null. */
export function parseStatus(entity: StatusEntity, value: unknown): string | null {
    if (typeof value !== "string") return null;
    const normalized = value.trim().toUpperCase();
    return allowedStatuses(entity).includes(normalized) ? normalized : null;
}

export function isTerminalStatus(entity: StatusEntity, status: string): boolean {
    const table = STATUS_TRANSITIONS[entity] as Record<string, readonly string[]>;
    return Array.isArray(table[status]) && table[status].length === 0;
}

/** True for a legal move or a same-status idempotent no-op. */
export function canTransition(entity: StatusEntity, from: string, to: string): boolean {
    if (from === to) return allowedStatuses(entity).includes(to);
    const table = STATUS_TRANSITIONS[entity] as Record<string, readonly string[]>;
    return (table[from] ?? []).includes(to);
}

/** 409 message for an illegal jump, naming the allowed next states. */
export function transitionError(entity: StatusEntity, from: string, to: string): string {
    const table = STATUS_TRANSITIONS[entity] as Record<string, readonly string[]>;
    const next = table[from] ?? [];
    if (next.length === 0) {
        return `Cannot change status from ${from} to ${to}: ${from} is a final status. Create a new record or document to correct it.`;
    }
    return `Cannot change status from ${from} to ${to}. Allowed next statuses: ${next.join(", ")}.`;
}
