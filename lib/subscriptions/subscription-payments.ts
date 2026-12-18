import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";

/**
 * R1 (C2-01): subscription payment ledger.
 *
 * There is no payment table and no schema change is allowed in
 * this phase, so each collected subscription payment is an
 * ActivityLog record with action SUBSCRIPTION_PAYMENT and the
 * amount, date, source, and period in metadata. The record is
 * written in the same transaction as the subscription change,
 * never best-effort, so a renewal cannot succeed without its
 * payment record.
 *
 * Collected subscription revenue is the sum of payment records
 * plus, for subscriptions created before this ledger existed
 * and not yet touched by it, their stored amount once (the old
 * definition). The first time such a legacy subscription is
 * renewed, reactivated, or has its amount edited, a
 * legacy-baseline payment record materializes the amount that
 * was already collected, dated at the subscription creation.
 * From then on, editing the amount only changes the price of
 * future periods and can never rewrite collected history.
 * A dedicated payment table remains the Phase 4 schema item.
 */
export const SUBSCRIPTION_PAYMENT_ACTION = "SUBSCRIPTION_PAYMENT";

type PaymentActor = {
    id?: string;
    email?: string | null;
    role?: string;
    username?: string | null;
};

type PaymentSubscription = {
    id: string;
    userId: string;
    planName: string;
    amount: number;
    createdAt: Date;
};

export type SubscriptionPaymentSource =
    | "initial"
    | "renewal"
    | "reactivation"
    | "legacy-baseline";

type PaymentTx = Prisma.TransactionClient;

export async function recordSubscriptionPayment(
    tx: PaymentTx,
    actor: PaymentActor | null | undefined,
    subscription: PaymentSubscription,
    payment: {
        amount: number;
        source: SubscriptionPaymentSource;
        durationMonths?: number | null;
        recordedAt?: Date;
    }
): Promise<void> {
    const recordedAt = payment.recordedAt ?? new Date();
    await tx.activityLog.create({
        data: {
            createdAt: recordedAt,
            userId: actor?.id ?? undefined,
            userEmail: actor?.email ?? undefined,
            userRole: actor?.role ? String(actor.role) : undefined,
            username: actor?.username ?? undefined,
            action: SUBSCRIPTION_PAYMENT_ACTION,
            category: "business",
            summary: `Subscription payment ${payment.amount} EGP (${payment.source}) for ${subscription.planName}, user ${subscription.userId}`,
            resourceType: "Subscription",
            resourceId: subscription.id,
            metadata: {
                kind: "subscription-payment",
                subscriptionId: subscription.id,
                userId: subscription.userId,
                amount: payment.amount,
                currency: "EGP",
                source: payment.source,
                durationMonths: payment.durationMonths ?? null,
                recordedAt: recordedAt.toISOString(),
            },
        },
    });
}

/**
 * Materialize the pre-ledger collected amount for a legacy
 * subscription exactly once, before anything changes its
 * amount or adds a new payment. No-op when payment records
 * already exist for it.
 */
export async function ensureLegacyBaselinePayment(
    tx: PaymentTx,
    actor: PaymentActor | null | undefined,
    existing: PaymentSubscription
): Promise<void> {
    const already = await tx.activityLog.findFirst({
        where: {
            action: SUBSCRIPTION_PAYMENT_ACTION,
            resourceType: "Subscription",
            resourceId: existing.id,
        },
        select: { id: true },
    });
    if (already) return;
    await recordSubscriptionPayment(tx, actor, existing, {
        amount: existing.amount,
        source: "legacy-baseline",
        recordedAt: existing.createdAt,
    });
}

function paymentAmount(metadata: unknown): number {
    if (!metadata || typeof metadata !== "object") return 0;
    const amount = (metadata as Record<string, unknown>).amount;
    return typeof amount === "number" && Number.isFinite(amount) && amount > 0
        ? amount
        : 0;
}

/**
 * Collected subscription revenue: every recorded payment, plus
 * the stored amount once for each ACTIVE or ENDED subscription
 * that predates the ledger and has no payment record yet.
 */
export async function collectedSubscriptionRevenue(): Promise<number> {
    const [payments, subscriptions] = await Promise.all([
        prisma.activityLog.findMany({
            where: {
                action: SUBSCRIPTION_PAYMENT_ACTION,
                resourceType: "Subscription",
            },
            select: { resourceId: true, metadata: true },
        }),
        prisma.subscription.findMany({
            where: { status: { in: ["ACTIVE", "ENDED"] } },
            select: { id: true, amount: true },
        }),
    ]);
    const withPayments = new Set(
        payments.map((payment) => payment.resourceId).filter(Boolean)
    );
    const recorded = payments.reduce(
        (sum, payment) => sum + paymentAmount(payment.metadata),
        0
    );
    const legacy = subscriptions
        .filter((subscription) => !withPayments.has(subscription.id))
        .reduce((sum, subscription) => sum + subscription.amount, 0);
    return Math.round((recorded + legacy) * 100) / 100;
}
