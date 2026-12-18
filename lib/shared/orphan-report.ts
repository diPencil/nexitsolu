import { prisma } from "@/lib/db/prisma"
import { suspectedDuplicatePaidInvoices } from "@/lib/shared/revenue-dedupe"
import { shippingZoneNamesOf } from "@/lib/shared/product-validation"

/**
 * R3 (C2-10): retention and orphan risks, enumerable. Read-only
 * counts and bounded samples for the admin orphan report; it
 * never deletes or repairs anything. Retention decisions (how
 * long activity logs, notifications, and contact messages live)
 * stay with the owner and Phase 4, with one hard rule already
 * in force: NUMBER_ISSUED activity rows must never be pruned
 * while numbering depends on them.
 */
export async function orphanReport() {
    const now = Date.now()
    const days = (n: number) => new Date(now - n * 24 * 60 * 60 * 1000)
    const [
        categories,
        zones,
        products,
        duplicateReviewGroups,
        ordersPaidAboveTotal,
        pendingVerificationOld,
        activityLogCount,
        numberingIssuanceCount,
        notificationsOld,
        contactOld,
        techSupportOld,
        stalePendingLeads,
        duplicateWarning,
    ] = await Promise.all([
        prisma.category.findMany({ select: { name: true } }),
        prisma.shippingZone.findMany({ select: { name: true } }),
        prisma.product.findMany({
            select: { id: true, name: true, category: true, shippingZones: true },
            take: 2000,
        }),
        prisma.review
            .groupBy({
                by: ["userId", "productId"],
                _count: { _all: true },
                orderBy: { _count: { id: "desc" } },
                take: 1000,
            })
            .then((groups) => groups.filter((group) => group._count._all > 1)),
        prisma.order.count({
            where: { status: { not: "CANCELLED" }, paidAmount: { gt: 0 } },
        }),
        prisma.user.count({
            where: { status: "PENDING_VERIFICATION", createdAt: { lt: days(30) } },
        }),
        prisma.activityLog.count(),
        prisma.activityLog.count({ where: { action: "NUMBER_ISSUED" } }),
        prisma.notification.count({ where: { createdAt: { lt: days(180) } } }),
        prisma.contactMessage.count({ where: { createdAt: { lt: days(365) } } }),
        prisma.techSupportRequest.count({
            where: { status: { in: ["RESOLVED", "CLOSED"] }, createdAt: { lt: days(365) } },
        }),
        prisma.quotationRequest.count({
            where: { status: "PENDING", createdAt: { lt: days(7) } },
        }),
        suspectedDuplicatePaidInvoices(),
    ])

    const categoryNames = new Set(categories.map((row) => row.name))
    const zoneNames = new Set(zones.map((row) => row.name))
    const productsUnknownCategory = products.filter((p) => !categoryNames.has(p.category))
    const productsUnknownZone = products.filter((p) =>
        (shippingZoneNamesOf(p.shippingZones) ?? []).some((name) => !zoneNames.has(name))
    )
    // Orders paid above their total need a row-level compare;
    // bounded sample scan, count is exact within the bound.
    const paidOrders = await prisma.order.findMany({
        where: { status: { not: "CANCELLED" }, paidAmount: { gt: 0 } },
        select: { id: true, orderNumber: true, total: true, paidAmount: true },
        take: 2000,
    })
    const overpaid = paidOrders.filter((order) => (order.paidAmount ?? 0) > order.total + 0.01)

    return {
        generatedAt: new Date(now).toISOString(),
        readOnly: true,
        productsUnknownCategory: {
            count: productsUnknownCategory.length,
            sample: productsUnknownCategory.slice(0, 20).map((p) => ({ id: p.id, name: p.name, category: p.category })),
        },
        productsUnknownShippingZone: {
            count: productsUnknownZone.length,
            sample: productsUnknownZone.slice(0, 20).map((p) => ({ id: p.id, name: p.name })),
        },
        duplicateReviewGroups: {
            count: duplicateReviewGroups.length,
            sample: duplicateReviewGroups.slice(0, 20),
        },
        ordersPaidAboveTotal: {
            count: overpaid.length,
            scannedPaidOrders: ordersPaidAboveTotal,
            sample: overpaid.slice(0, 20),
        },
        suspectedDuplicatePaidInvoices: duplicateWarning,
        pendingVerificationOlderThan30Days: pendingVerificationOld,
        stalePendingLeadsOlderThan7Days: stalePendingLeads,
        retention: {
            activityLogRows: activityLogCount,
            numberingIssuanceRowsNeverPrune: numberingIssuanceCount,
            notificationsOlderThan180Days: notificationsOld,
            contactMessagesOlderThan365Days: contactOld,
            resolvedTechSupportOlderThan365Days: techSupportOld,
        },
    }
}
