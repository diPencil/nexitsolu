import { prisma } from "@/lib/db/prisma"
import { expireUnpaidOrders } from "@/lib/shared/order-stock"

/**
 * R3 (B2-23): the scheduled-job design for this project.
 *
 * There is no cron, queue, or worker inside the app, and adding
 * an in-process timer would run once per instance with no
 * locking. Instead, time-based work is split in two:
 * - Lazy/on-read enforcement where a user is already looking:
 *   unpaid order expiry on order list and checkout, subscription
 *   effective status on read. These stay as they are.
 * - One maintenance endpoint, POST /api/internal/maintenance,
 *   that an external scheduler calls on a timetable (hosting
 *   cron, a systemd timer, or an uptime service with a header).
 *   It is gated by an admin session or the MAINTENANCE_SECRET
 *   bearer token, is safe to call repeatedly (every job is
 *   idempotent or conditional), and records each run in the
 *   activity log. Suggested schedule: every 15 minutes for order
 *   expiry; daily is enough for the counts below.
 *
 * Jobs today: expire stale unpaid PENDING orders globally with
 * stock restoration exactly once, and report (never silently
 * mutate) subscriptions past their end date that still read
 * ACTIVE, pending quotation leads older than 7 days, and old
 * notifications. Retention deletion, subscription reminders and
 * billing, and failed-email retry need owner decisions and the
 * Phase 4 schema work first; they are listed in the schema plan
 * and deliberately not automated here.
 */
export interface MaintenanceResult {
    expiredOrders: number
    subscriptionsPastEndStillActive: number
    stalePendingLeads: number
    notificationsOlderThan180Days: number
    ranAt: string
}

export async function runMaintenance(): Promise<MaintenanceResult> {
    const now = new Date()
    const expiredOrders = await expireUnpaidOrders({ limit: 200 })
    const [subscriptionsPastEndStillActive, stalePendingLeads, notificationsOlderThan180Days] =
        await Promise.all([
            prisma.subscription.count({
                where: { status: "ACTIVE", endDate: { lte: now } },
            }),
            prisma.quotationRequest.count({
                where: {
                    status: "PENDING",
                    createdAt: { lt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) },
                },
            }),
            prisma.notification.count({
                where: {
                    createdAt: { lt: new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000) },
                },
            }),
        ])
    const result: MaintenanceResult = {
        expiredOrders,
        subscriptionsPastEndStillActive,
        stalePendingLeads,
        notificationsOlderThan180Days,
        ranAt: now.toISOString(),
    }
    await prisma.activityLog.create({
        data: {
            action: "MAINTENANCE_RUN",
            category: "system",
            summary: `Maintenance run: expired ${expiredOrders} unpaid order(s), ${subscriptionsPastEndStillActive} subscription(s) past end, ${stalePendingLeads} stale lead(s)`,
            resourceType: "maintenance",
            metadata: { ...result },
        },
    })
    return result
}
