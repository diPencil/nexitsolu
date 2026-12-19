"use client"

import { useState, useEffect } from "react"
import { motion } from "motion/react"
import { ShoppingCart, Eye, Loader2, Package, X } from "lucide-react"
import { Button } from "@/components/ui/actions/button"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { statusLabel } from "@/lib/shared/admin-labels"

export default function AdminOrders() {
    const { lang, t } = useLanguage()
    const [orders, setOrders] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [filter, setFilter] = useState("ALL")
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [countsByStatus, setCountsByStatus] = useState<Record<string, number>>({})
    const [allCount, setAllCount] = useState(0)
    const [selectedOrder, setSelectedOrder] = useState<any>(null)
    const [confirmStatus, setConfirmStatus] = useState<{ isOpen: boolean, id: string | null, status: string }>({ isOpen: false, id: null, status: "" })
    const [pendingVerificationCount, setPendingVerificationCount] = useState(0)
    const [confirmPayment, setConfirmPayment] = useState<{ isOpen: boolean, id: string | null, action: string }>({ isOpen: false, id: null, action: "" })

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchOrders()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, search, filter])

    const fetchOrders = async () => {
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (filter === "PENDING_VERIFICATION") params.set("payment", filter)
            else if (filter !== "ALL") params.set("status", filter)
            if (search.trim()) params.set("search", search.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/orders?${params.toString()}`
            )
            if (!result.ok || !result.data) {
                setOrders([])
                setTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل الطلبات" : "Failed to load orders")
                return
            }
            setOrders(ensureArray(result.data.items))
            setTotal(result.data.total ?? 0)
            setTotalPages(result.data.totalPages ?? 1)
            const summary = result.data.summary as
                | { countsByStatus?: Record<string, number>; allCount?: number; pendingVerificationCount?: number }
                | undefined
            setCountsByStatus(summary?.countsByStatus ?? {})
            setPendingVerificationCount(summary?.pendingVerificationCount ?? 0)
            setAllCount(summary?.allCount ?? result.data.total ?? 0)
        } finally {
            setIsLoading(false)
        }
    }

    const statusColors: Record<string, string> = {
        PENDING: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
        PROCESSING: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
        SHIPPED: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
        DELIVERED: 'bg-green-500/10 text-green-500 border-green-500/20',
        CANCELLED: 'bg-red-500/10 text-red-500 border-red-500/20',
    }

    const statusLabels: Record<string, { ar: string, en: string }> = {
        ALL: { ar: 'الكل', en: 'All' },
        PENDING: { ar: 'قيد الانتظار', en: 'Pending' },
        PROCESSING: { ar: 'قيد التجهيز', en: 'Processing' },
        SHIPPED: { ar: 'تم الشحن', en: 'Shipped' },
        DELIVERED: { ar: 'تم التسليم', en: 'Delivered' },
        CANCELLED: { ar: 'ملغى', en: 'Cancelled' },
    }

    const statusFilters = ['ALL', 'PENDING_VERIFICATION', 'PENDING', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']
    // Mirrors lib/shared/status-transitions.ts (order table). The server
    // enforces the same table; the UI simply does not offer illegal jumps.
    const nextStatuses: Record<string, string[]> = {
        PENDING: ['PROCESSING', 'CANCELLED'],
        PROCESSING: ['SHIPPED', 'CANCELLED'],
        SHIPPED: ['DELIVERED'],
        DELIVERED: [],
        CANCELLED: [],
    }
    // Status filter, search, and pagination happen on the server (Phase 3).
    const filteredOrders = orders

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'إدارة الطلبات' : 'Orders Management'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'تابع وأدر طلبات العملاء.' : 'Track and manage customer orders.'}</p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-border px-4 py-2 rounded-2xl">
                        <ShoppingCart className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{allCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'طلب' : 'orders'}</span>
                    </div>
                </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
                <Input
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                    placeholder={lang === 'ar' ? 'ابحث برقم الطلب أو العميل أو الهاتف...' : 'Search by order number, customer, or phone...'}
                    className="w-full sm:w-80 rounded-2xl"
                    aria-label={lang === 'ar' ? 'بحث في الطلبات' : 'Search orders'}
                />
                {statusFilters.map(s => (
                    <Button aria-label={lang === 'ar' ? "تصفية" : "Filter"} variant="bare"
                        key={s}
                        onClick={() => { setFilter(s); setPage(1) }}
                        className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${filter === s
                                ? 'bg-[#0066FF] text-primary-foreground'
                                : 'bg-secondary text-muted-foreground hover:text-foreground border border-border'
                            }`}
                    >
                        {s === 'PENDING_VERIFICATION' ? t("common.payment_pending_verification") : statusLabels[s]?.[lang] || s}
                        {s === 'PENDING_VERIFICATION' ? (
                            <span className="ms-1.5 opacity-60">({pendingVerificationCount})</span>
                        ) : s !== 'ALL' && (
                            <span className="ms-1.5 opacity-60">({countsByStatus[s] ?? 0})</span>
                        )}
                    </Button>
                ))}
            </div>

            {/* Orders Table */}
            <div className="bg-card border border-border rounded-2xl shadow-none overflow-hidden">
                {isLoading ? (
                    <div className="py-20 text-center">
                        <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto" />
                    </div>
                ) : filteredOrders.length === 0 ? (
                    <div className="py-20 text-center">
                        <ShoppingCart className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground">{lang === 'ar' ? 'لا توجد طلبات' : 'No orders found'}</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-border bg-muted/50">
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'رقم الطلب' : 'Order ID'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'العميل' : 'Customer'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'المنتجات' : 'Items'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'المبلغ' : 'Total'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-end">{lang === 'ar' ? 'عرض' : 'View'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filteredOrders.map((order, i) => (
                                    <motion.tr
                                        key={order.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: i * 0.03 }}
                                        className="hover:bg-muted/50 transition-all"
                                    >
                                        <td className="px-6 py-4">
                                            <span className="text-xs font-mono font-bold text-[#0066FF]">#{order.id.slice(-6).toUpperCase()}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div>
                                                <p className="text-sm font-medium">{order.user?.name || 'N/A'}</p>
                                                <p className="text-[10px] text-muted-foreground">{order.user?.email}</p>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-sm">{order.items?.length || 0} {lang === 'ar' ? 'منتجات' : 'items'}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                             <span className="text-sm font-bold">{order.total} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className={`text-[10px] px-2.5 py-1 rounded-md border font-bold ${statusColors[order.status] || statusColors.PENDING}`}>
                                                    {statusLabels[order.status]?.[lang] || order.status}
                                                </span>
                                                {order.paymentStatus === 'PENDING_VERIFICATION' && (
                                                    <span className="text-[10px] px-2.5 py-1 rounded-md border font-bold bg-amber-500/10 text-amber-500 border-amber-500/30">
                                                        {t("common.payment_pending_verification")}
                                                    </span>
                                                )}
                                                {order.paymentStatus === 'PAID' && (
                                                    <span className="text-[10px] px-2.5 py-1 rounded-md border font-bold bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                                                        {t("common.status_paid")}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-xs text-muted-foreground">{new Date(order.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}</span>
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <Button aria-label={lang === 'ar' ? "عرض التفاصيل" : "View details"} variant="bare"
                                                onClick={() => setSelectedOrder(order)}
                                                className="p-2 rounded-lg bg-muted border border-border text-muted-foreground hover:text-foreground transition-all"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                            </Button>
                                        </td>
                                    </motion.tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <AdminPagination
                page={page}
                totalPages={totalPages}
                total={total}
                lang={lang}
                onPageChange={setPage}
            />
            {/* Order Detail Modal */}
            {selectedOrder && (
                <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-black/50" onClick={() => setSelectedOrder(null)}>
                    <motion.div
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        onClick={e => e.stopPropagation()}
                        className="w-full max-w-lg bg-card border border-border rounded-2xl shadow-none overflow-hidden"
                    >
                        <div className="p-6 border-b border-border flex items-center justify-between">
                            <div>
                                <h3 className="font-bold">{lang === 'ar' ? 'الطلب' : 'Order'} #{selectedOrder.id.slice(-6).toUpperCase()}</h3>
                                <p className="text-xs text-muted-foreground">{new Date(selectedOrder.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}</p>
                            </div>
                            <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" onClick={() => setSelectedOrder(null)} className="p-2 hover:bg-accent/50 rounded-lg"><X className="w-4 h-4" /></Button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'العميل' : 'Customer'}</span>
                                <span className="text-sm font-medium">{selectedOrder.user?.name || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</span>
                                <span className="text-sm">{selectedOrder.user?.email}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'الحالة' : 'Status'}</span>
                                <NativeSelect aria-label={lang === 'ar' ? "حالة الطلب" : "Order status"} 
                                    className={`text-[10px] px-2.5 py-1 rounded-md border font-bold bg-transparent outline-none cursor-pointer ${statusColors[selectedOrder.status]}`}
                                    value={selectedOrder.status}
                                    onChange={(e) => {
                                        setConfirmStatus({
                                            isOpen: true,
                                            id: selectedOrder.id,
                                            status: e.target.value
                                        })
                                    }}
                                >
                                    {[selectedOrder.status, ...(nextStatuses[selectedOrder.status] || [])].map(s => (
                                        <option key={s} value={s} className="bg-background text-foreground">{statusLabels[s]?.[lang] || s}</option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'كود التتبع' : 'Tracking Code'}</span>
                                <span className="text-[10px] font-mono select-all bg-white/5 px-2 py-1 rounded border border-border">{selectedOrder.id}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'}</span>
                                <span className="text-sm font-bold text-[#0066FF] capitalize">{selectedOrder.paymentMethod ? selectedOrder.paymentMethod.replace(/_/g, ' ') : 'N/A'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'نوع الدفع' : 'Payment Type'}</span>
                                <span className="text-sm font-bold">{selectedOrder.paymentType === 'DEPOSIT' ? (lang === 'ar' ? 'عربون 30%' : '30% Deposit') : (lang === 'ar' ? 'دفع كامل' : 'Full Payment')}</span>
                            </div>
                            {selectedOrder.transactionId && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'رقم العملية' : 'Transaction ID'}</span>
                                    <span className="text-xs font-mono select-all bg-white/5 px-2 py-1 rounded border border-border">{selectedOrder.transactionId}</span>
                                </div>
                            )}
                            {selectedOrder.senderPhone && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'رقم المحول' : 'Sender Phone'}</span>
                                    <span className="text-sm font-bold text-foreground">{selectedOrder.senderPhone}</span>
                                </div>
                            )}
                            <div className="flex justify-between items-start pt-3 border-t border-border">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'بيانات الشحن' : 'Shipping Info'}</span>
                                <div className="text-end">
                                    <p className="text-sm font-bold text-foreground">{selectedOrder.shippingName || 'N/A'}</p>
                                    <p className="text-xs text-muted-foreground">{selectedOrder.shippingPhone}</p>
                                    <p className="text-xs text-muted-foreground/70 max-w-[200px] truncate">{selectedOrder.shippingCity} - {selectedOrder.shippingAddress}</p>
                                </div>
                            </div>
                            <div className="flex justify-between items-center pt-3 border-t border-border">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'الإجمالي' : 'Total'}</span>
                                 <span className="text-base font-bold text-[#0066FF]">{selectedOrder.total} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{lang === 'ar' ? 'المدفوع إلكترونياً' : 'Paid Amount'}</span>
                                 <span className="text-sm font-bold text-emerald-500">{selectedOrder.paidAmount ?? 0} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-sm text-muted-foreground">{t("common.payment_status")}</span>
                                <span className={`text-[10px] px-2.5 py-1 rounded-md border font-bold ${selectedOrder.paymentStatus === 'PENDING_VERIFICATION' ? 'bg-amber-500/10 text-amber-500 border-amber-500/30' : selectedOrder.paymentStatus === 'PAID' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-white/5 text-muted-foreground border-border'}`}>
                                    {selectedOrder.paymentStatus === 'PENDING_VERIFICATION'
                                        ? t("common.payment_pending_verification")
                                        : selectedOrder.paymentStatus === 'PAID'
                                          ? t("common.status_paid")
                                          : t("common.payment_unpaid")}
                                </span>
                            </div>
                            {selectedOrder.paymentStatus === 'PENDING_VERIFICATION' && (
                                <div className="flex gap-2 pt-1">
                                    <Button
                                        variant="bare"
                                        onClick={() => setConfirmPayment({ isOpen: true, id: selectedOrder.id, action: "VERIFY_PAYMENT" })}
                                        className="flex-1 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition-all"
                                    >
                                        {t("common.payment_verify")}
                                    </Button>
                                    <Button
                                        variant="bare"
                                        onClick={() => setConfirmPayment({ isOpen: true, id: selectedOrder.id, action: "REJECT_PAYMENT" })}
                                        className="flex-1 h-10 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 text-sm font-bold transition-all"
                                    >
                                        {t("common.payment_reject")}
                                    </Button>
                                </div>
                            )}
                            <div className="border-t border-border pt-4">
                                <p className="text-xs text-muted-foreground font-bold mb-3 uppercase">{lang === 'ar' ? 'المنتجات' : 'Items'}</p>
                                {selectedOrder.items?.map((item: any) => (
                                    <div key={item.id} className="flex items-center justify-between py-2">
                                        <div className="flex items-center gap-2">
                                            <Package className="w-4 h-4 text-muted-foreground/60" />
                                            <span className="text-sm">{lang === 'ar' ? item.product?.nameAr || item.product?.name : item.product?.name || 'Product'}</span>
                                        </div>
                                         <span className="text-xs text-muted-foreground">{item.quantity} × {item.price} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}

            <ConfirmDialog 
                isOpen={confirmStatus.isOpen}
                onConfirm={async () => {
                    if (!confirmStatus.id) return
                    const result = await adminFetch<any>('/api/admin/orders', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: confirmStatus.id, status: confirmStatus.status })
                    })
                    if (!result.ok) {
                        toastAdminError(result.error, lang === 'ar' ? "فشل تحديث الحالة" : "Failed to update status")
                        return
                    }
                    if (selectedOrder && selectedOrder.id === confirmStatus.id && result.data) {
                        setSelectedOrder(result.data)
                    }
                    fetchOrders()
                    toast.success(lang === 'ar' ? "تم تحديث الحالة بنجاح" : "Status updated successfully")
                    setConfirmStatus({ isOpen: false, id: null, status: "" })
                }}
                onCancel={() => setConfirmStatus({ isOpen: false, id: null, status: "" })}
                title={lang === 'ar' ? 'تحديث حالة الطلب؟' : 'Update Order Status?'}
                message={lang === 'ar' 
                    ? `هل أنت متأكد من تغيير حالة الطلب إلى ${statusLabel(confirmStatus.status, lang)}؟` 
                    : `Are you sure you want to change order status to ${statusLabel(confirmStatus.status, lang)}?`
                }
                confirmText={lang === 'ar' ? 'تأكيد' : 'Confirm'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
                danger={confirmStatus.status === 'CANCELLED'}
            />
            <ConfirmDialog
                isOpen={confirmPayment.isOpen}
                onConfirm={async () => {
                    if (!confirmPayment.id) return
                    const result = await adminFetch<any>('/api/admin/orders', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: confirmPayment.id, action: confirmPayment.action })
                    })
                    if (!result.ok) {
                        toastAdminError(result.error, lang === 'ar' ? "فشل تنفيذ إجراء الدفع" : "Payment action failed")
                        return
                    }
                    if (selectedOrder && selectedOrder.id === confirmPayment.id && result.data) {
                        setSelectedOrder(result.data)
                    }
                    fetchOrders()
                    toast.success(confirmPayment.action === 'VERIFY_PAYMENT' ? t("common.payment_verified") : t("common.payment_rejected"))
                    setConfirmPayment({ isOpen: false, id: null, action: "" })
                }}
                onCancel={() => setConfirmPayment({ isOpen: false, id: null, action: "" })}
                title={confirmPayment.action === 'VERIFY_PAYMENT' ? t("common.payment_verify") : t("common.payment_reject")}
                message={confirmPayment.action === 'VERIFY_PAYMENT' ? t("common.payment_verify_confirm") : t("common.payment_reject_confirm")}
                confirmText={lang === 'ar' ? 'تأكيد' : 'Confirm'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
                danger={confirmPayment.action === 'REJECT_PAYMENT'}
            />
        </div>
    )
}
