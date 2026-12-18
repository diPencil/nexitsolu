import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { notifyAdmins } from "@/lib/messaging/notifications";
import {
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api";
import {
    canTransition,
    parseStatus,
    transitionError,
} from "@/lib/shared/status-transitions";
import {
    addMonths,
    effectiveSubscriptionStatus,
    renewedEndDate,
    withEffectiveStatus,
} from "@/lib/subscriptions/subscription-expiry";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { optionalNumber, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { logBusinessActivity, sessionUser } from "@/lib/activity/log-business-activity";
import {
    ensureLegacyBaselinePayment,
    recordSubscriptionPayment,
} from "@/lib/subscriptions/subscription-payments";

async function resolveServiceKeyForWrite(
    raw: unknown,
    opts?: { allowInactiveIfMatches?: string | null }
): Promise<string | null> {
    if (raw == null || raw === "") return null;
    const k = String(raw).trim();
    if (!k) return null;
    // No seeding here (C-18): creating a subscription must not
    // resurrect a service catalog an admin deleted. Seeding happens
    // only on the admin subscription-services route.
    const row = await prisma.subscriptionService.findFirst({
        where: { key: k },
    });
    if (!row) return null;
    if (row.active) return k;
    if (opts?.allowInactiveIfMatches === k) return k;
    return null;
}

const subscriptionCreateSchema = z.object({
    userId: requiredString(100, "Customer"),
    planName: requiredString(200, "Plan name"),
    amount: optionalNumber("Amount"),
    type: optionalString(50, "Type"),
    durationMonths: optionalNumber("Duration"),
    serviceKey: optionalString(100, "Service"),
});
const subscriptionPatchSchema = z.object({
    id: requiredString(100, "Subscription id"),
    action: optionalString(50, "Action"),
    planName: z
        .union([z.string().max(200), z.null(), z.undefined()])
        .transform((v) => (v === null ? "" : v?.trim())),
    amount: optionalNumber("Amount"),
    type: optionalString(50, "Type"),
    status: optionalString(50, "Status"),
    serviceKey: z
        .union([z.string().max(100), z.null(), z.undefined()])
        .transform((v) => (v === null ? "" : v?.trim())),
    durationMonths: optionalNumber("Duration"),
});

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        // Phase 3: server pagination and search. The status
        // filter understands the effective status: ACTIVE means
        // stored ACTIVE and not past endDate, EXPIRED means stored
        // ACTIVE past endDate, ENDED is the stored history state.
        // Summary counts cover the whole list for the tabs.
        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const statusParam = searchParams.get("status")?.toUpperCase();
        const now = new Date();
        let statusWhere: Record<string, unknown> = {};
        if (statusParam && statusParam !== "ALL") {
            if (statusParam === "ACTIVE") {
                statusWhere = { status: "ACTIVE", endDate: { gt: now } };
            } else if (statusParam === "EXPIRED") {
                statusWhere = { status: "ACTIVE", endDate: { lte: now } };
            } else if (statusParam === "ENDED" || statusParam === "HISTORY") {
                statusWhere = { status: "ENDED" };
            } else {
                return jsonError("Invalid subscription status filter. Use ACTIVE, EXPIRED, or ENDED.", 400);
            }
        }
        const { search } = pagination.params;
        const where = {
            ...statusWhere,
            ...(search
                ? {
                      OR: [
                          { planName: { contains: search } },
                          { serviceKey: { contains: search } },
                          { user: { name: { contains: search } } },
                          { user: { email: { contains: search } } },
                      ],
                  }
                : {}),
        };
        const [subscriptions, total, liveCount, expiredCount, endedCount, allCount] =
            await Promise.all([
                prisma.subscription.findMany({
                    where,
                    include: {
                        user: { select: { name: true, email: true, username: true } }
                    },
                    orderBy: { createdAt: 'desc' },
                    skip: pagination.params.skip,
                    take: pagination.params.take,
                }),
                prisma.subscription.count({ where }),
                prisma.subscription.count({ where: { status: "ACTIVE", endDate: { gt: now } } }),
                prisma.subscription.count({ where: { status: "ACTIVE", endDate: { lte: now } } }),
                prisma.subscription.count({ where: { status: "ENDED" } }),
                prisma.subscription.count(),
            ]);
        // Phase 2 expiry on read: ACTIVE past endDate reads EXPIRED.
        return listResponse(
            subscriptions.map((sub) => withEffectiveStatus(sub)),
            total,
            pagination.params,
            { liveCount, expiredCount, endedCount, allCount }
        );
    } catch (error) {
        console.error("Subscription route error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(req, subscriptionCreateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const { userId, planName, serviceKey } = body;
        const amountValue = body.amount;
        if (amountValue === undefined || amountValue < 0) {
            return jsonError("Amount must be a number of 0 or more", 400);
        }
        const durationValue = body.durationMonths ?? 1;
        if (
            !Number.isInteger(durationValue) ||
            durationValue <= 0 ||
            durationValue > 120
        ) {
            return jsonError("Duration must be a whole number of months between 1 and 120", 400);
        }
        const typeValue = body.type?.toUpperCase() ?? "MONTHLY";
        if (!["MONTHLY", "YEARLY"].includes(typeValue)) {
            return jsonError("Invalid subscription type. Use MONTHLY or YEARLY.", 400);
        }

        const sk = await resolveServiceKeyForWrite(serviceKey);
        if (!sk) {
            return jsonError("Valid service is required", 400);
        }

        const endDate = addMonths(new Date(), durationValue);

        // R1 (C2-01): the initial collected amount is recorded
        // as a payment in the same transaction as the creation.
        const sub = await prisma.$transaction(async (tx) => {
            const created = await tx.subscription.create({
                data: {
                    userId,
                    planName,
                    serviceKey: sk,
                    amount: amountValue,
                    type: typeValue,
                    endDate,
                    status: "ACTIVE",
                },
            });
            await recordSubscriptionPayment(tx, sessionUser(session), created, {
                amount: amountValue,
                source: "initial",
                durationMonths: durationValue,
            });
            return created;
        });

        // Notify User
        await prisma.notification.create({
            data: {
                userId,
                title: "New Subscription",
                message: `Admin has added a new active plan: ${planName} (service: ${sk}). It expires on ${endDate.toLocaleDateString()}.`,
                type: "SYSTEM",
            },
        });

        await notifyAdmins(
            "اشتراك جديد", "New Subscription",
            `تم تفعيل خطة ${planName}`, `Plan ${planName} has been activated`,
            "SUBSCRIPTION"
        );

        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_CREATE",
            summary: `Created subscription ${planName} for user ${userId}, ${amountValue} EGP`,
            resourceType: "Subscription",
            resourceId: sub.id,
            req,
        });
        return NextResponse.json(withEffectiveStatus(sub));
    } catch (error) {
        console.error("Subscription route error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(req, subscriptionPatchSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const { id, planName, amount, type, status, serviceKey } = body;

        const existing = await prisma.subscription.findUnique({ where: { id } });
        if (!existing) return jsonError("Subscription not found", 404);

        // Phase 2 manual renewal: extend endDate from
        // max(today, current endDate) and keep or restore ACTIVE.
        // Works for live, expired, and ended subscriptions.
        if (body.action === "renew") {
            const durationValue = body.durationMonths ?? null;
            if (
                durationValue === null ||
                !Number.isInteger(durationValue) ||
                durationValue <= 0 ||
                durationValue > 120
            ) {
                return jsonError(
                    "Renewing requires durationMonths, a whole number of months between 1 and 120.",
                    400
                );
            }
            // R1 (C2-01): renewal collects money, so it records a
            // payment. The amount defaults to the subscription
            // price; the admin may send the amount actually
            // collected, which also becomes the future price.
            const renewalAmount = body.amount ?? existing.amount;
            if (renewalAmount === null || renewalAmount < 0) {
                return jsonError("Amount must be a number of 0 or more", 400);
            }
            const wasLive = effectiveSubscriptionStatus(existing) === "ACTIVE";
            const endDate = renewedEndDate(existing.endDate, durationValue);
            const renewed = await prisma.$transaction(async (tx) => {
                await ensureLegacyBaselinePayment(tx, sessionUser(session), existing);
                const updated = await tx.subscription.update({
                    where: { id },
                    data: {
                        status: "ACTIVE",
                        endDate,
                        amount: renewalAmount,
                        ...(wasLive ? {} : { startDate: new Date() }),
                    },
                });
                await recordSubscriptionPayment(tx, sessionUser(session), updated, {
                    amount: renewalAmount,
                    source: "renewal",
                    durationMonths: durationValue,
                });
                return updated;
            });
            await prisma.notification.create({
                data: {
                    userId: existing.userId,
                    title: "تم تجديد الاشتراك|Subscription Renewed",
                    message: `تم تجديد خطة ${existing.planName} حتى ${endDate.toLocaleDateString()}|Plan ${existing.planName} has been renewed until ${endDate.toLocaleDateString()}`,
                    type: "SUBSCRIPTION",
                },
            });
            await logBusinessActivity(sessionUser(session), {
                action: "SUBSCRIPTION_RENEW",
                summary: `Renewed subscription ${existing.planName} for user ${existing.userId} by ${durationValue} months, payment ${renewalAmount} EGP recorded`,
                resourceType: "Subscription",
                resourceId: id,
                req,
            });
            return NextResponse.json({
                ...withEffectiveStatus(renewed),
                paymentRecordedAmount: renewalAmount,
            });
        }

        const data: Record<string, unknown> = {};
        if (planName !== undefined) {
            if (!planName) return jsonError("Plan name cannot be empty", 400);
            data.planName = planName;
        }
        if (amount !== undefined) {
            const amountValue = amount;
            if (amountValue === null || amountValue < 0) {
                return jsonError("Amount must be a number of 0 or more", 400);
            }
            data.amount = amountValue;
        }
        if (type !== undefined) {
            const typeValue = type?.toUpperCase();
            if (!typeValue || !["MONTHLY", "YEARLY"].includes(typeValue)) {
                return jsonError("Invalid subscription type. Use MONTHLY or YEARLY.", 400);
            }
            data.type = typeValue;
        }
        if (status !== undefined && status !== "") {
            const parsedStatus = parseStatus("subscription", status);
            if (!parsedStatus) {
                return jsonError("Invalid subscription status. Use ACTIVE or ENDED.", 400);
            }
            if (!canTransition("subscription", existing.status, parsedStatus)) {
                return jsonError(
                    transitionError("subscription", existing.status, parsedStatus),
                    409
                );
            }
            if (existing.status === "ENDED" && parsedStatus === "ACTIVE") {
                // Reactivation must set a new end date (A-52); without a
                // positive duration it would resurrect an expired plan.
                const durationValue = body.durationMonths ?? null;
                if (
                    durationValue === null ||
                    !Number.isInteger(durationValue) ||
                    durationValue <= 0 ||
                    durationValue > 120
                ) {
                    return jsonError(
                        "Reactivating an ended subscription requires durationMonths (1 to 120) so a new end date is set. Create a new subscription instead, or send a duration.",
                        409
                    );
                }
                data.endDate = renewedEndDate(existing.endDate, durationValue);
                data.startDate = new Date();
            }
            data.status = parsedStatus;
        }
        // Zod output always carries the key; undefined means the
        // caller did not send it, so the stored service stays.
        if (serviceKey !== undefined) {
            const sk = await resolveServiceKeyForWrite(serviceKey, {
                allowInactiveIfMatches: existing.serviceKey ?? null,
            });
            if (!sk) {
                return jsonError("Valid service is required", 400);
            }
            data.serviceKey = sk;
        }
        // R1 (C2-01): before an amount edit, materialize the
        // legacy baseline at the old amount so collected history
        // does not move. Reactivating an ended subscription for
        // a new period also records its payment.
        const reactivating =
            existing.status === "ENDED" && data.status === "ACTIVE";
        const sub = await prisma.$transaction(async (tx) => {
            if (data.amount !== undefined || reactivating) {
                await ensureLegacyBaselinePayment(tx, sessionUser(session), existing);
            }
            const updated = await tx.subscription.update({
                where: { id },
                data: data as any,
            });
            if (reactivating) {
                await recordSubscriptionPayment(tx, sessionUser(session), updated, {
                    amount: updated.amount,
                    source: "reactivation",
                    durationMonths: body.durationMonths ?? null,
                });
            }
            return updated;
        });
        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_UPDATE",
            summary: `Updated subscription ${sub.planName} for user ${sub.userId}: ${sub.status}, ${sub.amount} EGP`,
            resourceType: "Subscription",
            resourceId: id,
            req,
        });
        return NextResponse.json(withEffectiveStatus(sub));
    } catch (error) {
        console.error("Subscription route error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const id = searchParams.get("id");

        if (!id) return jsonError("Missing id", 400);

        const existing = await prisma.subscription.findUnique({
            where: { id },
            select: { status: true, planName: true, userId: true },
        });
        if (!existing) return jsonError("Subscription not found", 404);
        // User specifically asked not to delete, but to "stop" it.
        // Repeating the stop on an ENDED subscription is a no-op.
        if (existing.status !== "ENDED") {
            await prisma.subscription.update({
                where: { id },
                data: { status: "ENDED" },
            });
            await logBusinessActivity(sessionUser(session), {
                action: "SUBSCRIPTION_END",
                summary: `Ended subscription ${existing.planName} for user ${existing.userId}`,
                resourceType: "Subscription",
                resourceId: id,
                req,
            });
        }

        return new NextResponse("Terminated", { status: 200 });
    } catch (error) {
        console.error("Subscription route error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
