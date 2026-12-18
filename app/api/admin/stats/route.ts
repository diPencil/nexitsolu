import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import { requireAdmin } from "@/lib/shared/require-admin";
import { collectedSubscriptionRevenue } from "@/lib/subscriptions/subscription-payments";
import { suspectedDuplicatePaidInvoices } from "@/lib/shared/revenue-dedupe";

export async function GET() {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const [
            userCount,
            productCount,
            orderCount,
            invoiceCount,
            subscriptionCount,
            managedITCount,
            techSupportCount,
            contactMessageCount,
            reviewCount,
            companyCount,
            conversationCount,
            quotationCount,
            supplierCount,
            purchaseCount,
            internalExpenseCount,
            subscriptionPlanCount,
            subscriptionServiceCount,
            recentOrders,
            topCustomerGroups,
            collectedOrders,
            bookedOrders,
            paidInvoices,
            bookedInvoices,
            quotationRequestCount,
            newQuotationRequestCount,
            activeSubscriptionCount,
            expiredSubscriptionCount,
            subscriptions,
        ] = await Promise.all([
            prisma.user.count({ where: { role: "CUSTOMER" } }),
            prisma.product.count(),
            prisma.order.count(),
            prisma.invoice.count(),
            prisma.subscription.count(),
            prisma.managedITRequest.count(),
            prisma.techSupportRequest.count(),
            prisma.contactMessage.count(),
            prisma.review.count(),
            prisma.user.count({ where: { role: "COMPANY" } }),
            prisma.conversation.count(),
            prisma.quotation.count(),
            prisma.supplier.count(),
            prisma.purchase.count(),
            prisma.internalExpense.count(),
            prisma.subscriptionPlan.count(),
            prisma.subscriptionService.count(),
            prisma.order.findMany({
                take: 8,
                orderBy: { createdAt: "desc" },
                include: {
                    user: { select: { name: true, email: true } },
                    items: { include: { product: { select: { name: true } } } },
                },
            }),
            // Phase 3: top customers rank by non-cancelled orders
            // only. A customer whose orders all cancelled must not
            // top the list, and the shown count excludes cancelled.
            prisma.order.groupBy({
                by: ["userId"],
                where: { status: { not: "CANCELLED" } },
                _count: { _all: true },
                _sum: { paidAmount: true },
                orderBy: [{ _count: { userId: "desc" } }],
                take: 25,
            }),
            // Phase 1 revenue definition (owner default, pending joint
            // review): COLLECTED only. Paid amount on non-cancelled
            // orders, plus PAID invoices that are not linked to an order
            // (a linked invoice would double count the order payment),
            // plus recorded subscription payments (R1, C2-01:
            // initial, renewal, and reactivation payments from the
            // payment ledger, with a legacy baseline for older
            // subscriptions). Booked gross
            // is reported separately and never mixed into revenue.
            prisma.order.aggregate({
                _sum: { paidAmount: true },
                where: { status: { not: "CANCELLED" } },
            }),
            prisma.order.aggregate({
                _sum: { total: true },
                where: { status: { not: "CANCELLED" } },
            }),
            prisma.invoice.aggregate({
                _sum: { amount: true },
                where: { status: "PAID", orderId: null },
            }),
            prisma.invoice.aggregate({
                _sum: { amount: true },
                where: { status: { in: ["PENDING", "PAID"] }, orderId: null },
            }),
            prisma.quotationRequest.count(),
            prisma.quotationRequest.count({ where: { status: "PENDING" } }),
            // Expiry on read: live means ACTIVE and not past endDate.
            prisma.subscription.count({
                where: { status: "ACTIVE", endDate: { gt: new Date() } },
            }),
            prisma.subscription.count({
                where: { status: "ACTIVE", endDate: { lte: new Date() } },
            }),
            collectedSubscriptionRevenue(),
        ]);

        const round2 = (n: number) => Math.round(n * 100) / 100;
        // R3 (C2-02): suspected double-count warning only. The
        // collected definition above is unchanged until the
        // owner decides; the dashboard shows this warning so an
        // unlinked invoice for an order sale gets linked.
        const duplicateWarning = await suspectedDuplicatePaidInvoices();
        const revenueOrdersCollected = round2(collectedOrders._sum.paidAmount ?? 0);
        const revenueInvoicesPaid = round2(paidInvoices._sum.amount ?? 0);
        const revenueSubscriptions = round2(subscriptions);
        const stats = {
            totalRevenue: round2(
                revenueOrdersCollected + revenueInvoicesPaid + revenueSubscriptions
            ),
            revenueOrdersCollected,
            revenueInvoicesPaid,
            revenueSubscriptions,
            bookedGross: round2(
                (bookedOrders._sum.total ?? 0) +
                (bookedInvoices._sum.amount ?? 0) +
                revenueSubscriptions
            ),
            totalOrders: orderCount,
            totalCustomers: userCount,
            totalProducts: productCount,
            totalInvoices: invoiceCount,
            totalSubscriptions: subscriptionCount,
            activeSubscriptions: activeSubscriptionCount,
            expiredSubscriptions: expiredSubscriptionCount,
            totalQuotationRequests: quotationRequestCount,
            newQuotationRequests: newQuotationRequestCount,
            totalSubscriptionPlans: subscriptionPlanCount,
            totalSubscriptionServices: subscriptionServiceCount,
            totalManagedIT: managedITCount,
            totalTechSupport: techSupportCount,
            totalContactMessages: contactMessageCount,
            totalReviews: reviewCount,
            totalCompanies: companyCount,
            totalConversations: conversationCount,
            totalQuotations: quotationCount,
            totalSuppliers: supplierCount,
            totalPurchases: purchaseCount,
            totalInternalExpenses: internalExpenseCount,
            revenueDuplicateWarning: duplicateWarning,
        };

        const topUsers = await prisma.user.findMany({
            where: {
                id: { in: topCustomerGroups.map((group) => group.userId) },
                role: "CUSTOMER",
            },
            select: SAFE_USER_SELECT,
        });
        const topUserById = new Map(topUsers.map((user) => [user.id, user]));
        const topCustomers = topCustomerGroups
            .filter((group) => topUserById.has(group.userId))
            .slice(0, 5)
            .map((group) => ({
                ...topUserById.get(group.userId),
                _count: { orders: group._count._all },
                collectedTotal: round2(group._sum.paidAmount ?? 0),
            }));

        return NextResponse.json({ stats, recentOrders, topCustomers });
    } catch (error: unknown) {
        console.error("Admin stats error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
