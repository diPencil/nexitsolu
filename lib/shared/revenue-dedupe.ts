import { prisma } from "@/lib/db/prisma"

/**
 * R3 (C2-02): collected revenue adds paid orders plus PAID
 * invoices that are not linked to an order. If the same sale
 * exists as both, it double counts, and nothing in the schema
 * forces the link. Until the owner decides the revenue
 * definition and Phase 4 adds a standalone flag, this heuristic
 * only warns: an unlinked PAID invoice whose amount matches a
 * non-cancelled paid order of the same customer (order total or
 * amount actually paid, within one piastre) is a suspected
 * duplicate. Revenue figures themselves are not changed.
 */
export interface SuspectedDuplicateInvoice {
    invoiceId: string
    invoiceNo: string
    orderId: string
    orderNumber: string | null
    amount: number
}

export async function suspectedDuplicatePaidInvoices(
    limit = 20
): Promise<{ count: number; amount: number; items: SuspectedDuplicateInvoice[] }> {
    const invoices = await prisma.invoice.findMany({
        where: { status: "PAID", orderId: null },
        select: { id: true, invoiceNo: true, userId: true, amount: true },
        orderBy: { createdAt: "desc" },
        take: 500,
    })
    if (invoices.length === 0) return { count: 0, amount: 0, items: [] }
    const userIds = [...new Set(invoices.map((invoice) => invoice.userId))]
    const orders = await prisma.order.findMany({
        where: {
            userId: { in: userIds },
            status: { not: "CANCELLED" },
            paidAmount: { gt: 0 },
        },
        select: { id: true, orderNumber: true, userId: true, total: true, paidAmount: true },
        take: 2000,
    })
    const items: SuspectedDuplicateInvoice[] = []
    let amount = 0
    for (const invoice of invoices) {
        const match = orders.find(
            (order) =>
                order.userId === invoice.userId &&
                (Math.abs(order.total - invoice.amount) <= 0.01 ||
                    Math.abs((order.paidAmount ?? 0) - invoice.amount) <= 0.01)
        )
        if (!match) continue
        amount += invoice.amount
        if (items.length < limit) {
            items.push({
                invoiceId: invoice.id,
                invoiceNo: invoice.invoiceNo,
                orderId: match.id,
                orderNumber: match.orderNumber,
                amount: Math.round(invoice.amount * 100) / 100,
            })
        }
    }
    return {
        count: invoices.filter((invoice) =>
            orders.some(
                (order) =>
                    order.userId === invoice.userId &&
                    (Math.abs(order.total - invoice.amount) <= 0.01 ||
                        Math.abs((order.paidAmount ?? 0) - invoice.amount) <= 0.01)
            )
        ).length,
        amount: Math.round(amount * 100) / 100,
        items,
    }
}

/** Warning for one invoice about to be created or marked PAID. */
export async function duplicateInvoiceWarning(input: {
    userId: string
    amount: number
    orderId: string | null
}): Promise<string | null> {
    if (input.orderId) return null
    const order = await prisma.order.findFirst({
        where: {
            userId: input.userId,
            status: { not: "CANCELLED" },
            paidAmount: { gt: 0 },
            OR: [
                { total: { gte: input.amount - 0.01, lte: input.amount + 0.01 } },
                { paidAmount: { gte: input.amount - 0.01, lte: input.amount + 0.01 } },
            ],
        },
        select: { orderNumber: true },
    })
    if (!order) return null
    return `This customer already has a paid order (${order.orderNumber ?? "without number"}) for the same amount. If this invoice is for that order, link it to the order so collected revenue is not double counted.`
}
