/**
 * Phase 2 subscription lifecycle, owner defaults:
 * - Manual renewal extends endDate from max(today, current endDate),
 *   so renewing early never loses paid time and renewing late starts
 *   from today.
 * - Expiry is enforced on read, with no destructive job: a stored
 *   ACTIVE subscription whose endDate has passed reads as EXPIRED in
 *   the admin list, the customer list, stats, and the profile.
 * The stored status stays ACTIVE or ENDED; EXPIRED is the effective
 * status computed here, in one place.
 */

export type SubscriptionLike = {
    status: string;
    endDate: Date | string;
};

export function effectiveSubscriptionStatus(
    sub: SubscriptionLike,
    now: Date = new Date()
): string {
    if (sub.status === "ACTIVE" && new Date(sub.endDate).getTime() < now.getTime()) {
        return "EXPIRED";
    }
    return sub.status;
}

export function isSubscriptionExpired(
    sub: SubscriptionLike,
    now: Date = new Date()
): boolean {
    return effectiveSubscriptionStatus(sub, now) === "EXPIRED";
}

/** True only when the subscription currently grants service. */
export function isSubscriptionLive(
    sub: SubscriptionLike,
    now: Date = new Date()
): boolean {
    return effectiveSubscriptionStatus(sub, now) === "ACTIVE";
}

export function addMonths(date: Date, months: number): Date {
    const next = new Date(date);
    next.setMonth(next.getMonth() + months);
    return next;
}

/**
 * New end date for a manual renewal or reactivation: extend from the
 * later of today and the current endDate.
 */
export function renewedEndDate(
    currentEndDate: Date | string,
    durationMonths: number,
    now: Date = new Date()
): Date {
    const current = new Date(currentEndDate);
    const base = current.getTime() > now.getTime() ? current : now;
    return addMonths(base, durationMonths);
}

/** Attach effectiveStatus and isExpired for API responses. */
export function withEffectiveStatus<T extends SubscriptionLike>(
    sub: T,
    now: Date = new Date()
): T & { effectiveStatus: string; isExpired: boolean } {
    const effectiveStatus = effectiveSubscriptionStatus(sub, now);
    return { ...sub, effectiveStatus, isExpired: effectiveStatus === "EXPIRED" };
}
