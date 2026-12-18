import { prisma } from "@/lib/db/prisma"
import { STATIC_SUBSCRIPTION_SERVICE_OPTIONS } from "@/lib/subscriptions/subscription-services"

/**
 * R3 (C2-09): seed defaults exactly once, ever. The seeded-once
 * marker lives in the activity log, so deleting every default
 * service on purpose stays deleted; the next admin list load
 * does not resurrect them. Existing databases get the marker
 * backfilled the first time this runs with rows present.
 * Returns how many rows were created (0 normally).
 */
export const SERVICES_SEEDED_ACTION = "SUBSCRIPTION_SERVICES_SEEDED"

export async function ensureSubscriptionServicesSeeded(): Promise<number> {
    const marker = await prisma.activityLog.findFirst({
        where: { action: SERVICES_SEEDED_ACTION },
        select: { id: true },
    })
    const count = await prisma.subscriptionService.count()
    if (count > 0) {
        if (!marker) {
            await prisma.activityLog.create({
                data: {
                    action: SERVICES_SEEDED_ACTION,
                    category: "system",
                    summary: "Subscription services catalog already present; seeded-once marker recorded so deletions stay deleted",
                    resourceType: "SubscriptionService",
                },
            })
        }
        return 0
    }
    if (marker) return 0
    const created = await prisma.$transaction(async (tx) => {
        const result = await tx.subscriptionService.createMany({
            data: STATIC_SUBSCRIPTION_SERVICE_OPTIONS.map((o, i) => ({
                key: o.key,
                nameEn: o.labelEn,
                nameAr: o.labelAr,
                sortOrder: i,
                active: true,
            })),
        })
        await tx.activityLog.create({
            data: {
                action: SERVICES_SEEDED_ACTION,
                category: "system",
                summary: `Seeded ${result.count} default subscription services (first run only)`,
                resourceType: "SubscriptionService",
            },
        })
        return result.count
    })
    return created
}
