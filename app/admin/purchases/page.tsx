"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Plus, Search, Warehouse, Package, Truck, DollarSign, Calendar, X, Loader2, ArrowUpRight, BarChart3, CheckCircle2, AlertCircle, Wallet, Hash } from "lucide-react"

const PAYMENT_METHODS = ["INSTAPAY", "WALLET", "CASH", "BANK_TRANSFER"] as const

function paymentMethodLabel(method: string | null | undefined, lang: string) {
    const m = (method || "").toUpperCase()
    const map: Record<string, { en: string; ar: string }> = {
        INSTAPAY: { en: "InstaPay", ar: "انستاباي" },
        WALLET: { en: "Wallet", ar: "محفظة" },
        CASH: { en: "Cash", ar: "كاش" },
        BANK_TRANSFER: { en: "Bank transfer", ar: "تحويل بنكي" },
    }
    const row = map[m]
    if (!row) return method || "-"
    return lang === "ar" ? row.ar : row.en
}
import Link from "next/link"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Button } from "@/components/ui/actions/button"
import { toast } from "sonner"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { currencyLabel, statusLabel } from "@/lib/shared/admin-labels"

function purchasePaidDisplay(p: any) {
    return (p.paymentStatus || "UNPAID") === "PAID" ? p.amountPaid ?? 0 : 0
}

function purchaseDueDisplay(p: any) {
    if ((p.paymentStatus || "UNPAID") === "UNPAID") return p.totalPrice ?? 0
    return p.amountRemaining ?? Math.max(0, (p.totalPrice ?? 0) - (p.amountPaid ?? 0))
}

export default function PurchasesPage() {
    const { lang } = useLanguage()
    const [purchases, setPurchases] = useState<any[]>([])
    const [suppliers, setSuppliers] = useState<any[]>([])
    const [products, setProducts] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [searchTerm, setSearchTerm] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [summaryTotalValue, setSummaryTotalValue] = useState(0)
    const [summaryUnpaidRemaining, setSummaryUnpaidRemaining] = useState(0)
    const [summaryBySupplier, setSummaryBySupplier] = useState<
        { supplierId: string | null; name: string; total: number; count: number }[]
    >([])
    const [summaryStockUnits, setSummaryStockUnits] = useState<number | null>(null)
    const [detailModal, setDetailModal] = useState<"operations" | "value" | "stock" | null>(null)

    const [formData, setFormData] = useState({
        supplierId: "",
        productId: "",
        quantity: "",
        unitPrice: "",
        status: "COMPLETED",
        paymentStatus: "UNPAID" as "PAID" | "UNPAID",
        paymentMethod: "" as string,
        transactionRef: "",
        amountPaid: "",
    })

    const fetchData = async () => {
        setIsLoading(true)
        try {
            const purchaseParams = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (searchTerm.trim()) {
                purchaseParams.set("search", searchTerm.trim())
            }
            const [purResult, supResult, proResult] = await Promise.all([
                adminFetch<PaginatedList<any>>(
                    `/api/admin/purchases?${purchaseParams.toString()}`
                ),
                adminFetch<unknown[]>("/api/admin/suppliers"),
                adminFetch<PaginatedList<any>>(
                    "/api/admin/products?page=1&pageSize=500"
                ),
            ])

            if (purResult.ok && purResult.data) {
                setPurchases(ensureArray(purResult.data.items))
                setTotal(purResult.data.total ?? 0)
                setTotalPages(purResult.data.totalPages ?? 1)
                const summary = purResult.data.summary as
                    | {
                          totalValue?: number
                          unpaidRemaining?: number
                          bySupplier?: {
                              supplierId: string | null
                              name: string
                              total: number
                              count: number
                          }[]
                      }
                    | undefined
                setSummaryTotalValue(summary?.totalValue ?? 0)
                setSummaryUnpaidRemaining(summary?.unpaidRemaining ?? 0)
                setSummaryBySupplier(summary?.bySupplier ?? [])
            } else {
                setPurchases([])
                toastAdminError(purResult.error, lang === "ar" ? "فشل تحميل المشتريات" : "Failed to load purchases")
            }
            if (supResult.ok) {
                setSuppliers(ensureArray(supResult.data))
            } else {
                setSuppliers([])
                toastAdminError(supResult.error, lang === "ar" ? "فشل تحميل الموردين" : "Failed to load suppliers")
            }
            if (proResult.ok && proResult.data) {
                setProducts(ensureArray(proResult.data.items))
                const productSummary = proResult.data.summary as
                    | { totalStockUnits?: number }
                    | undefined
                setSummaryStockUnits(productSummary?.totalStockUnits ?? null)
            } else {
                setProducts([])
                toastAdminError(proResult.error, lang === "ar" ? "فشل تحميل المنتجات" : "Failed to load products")
            }
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchData()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, searchTerm])

    useEffect(() => {
        if (!detailModal) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setDetailModal(null)
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [detailModal])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formData.supplierId || !formData.productId || !formData.quantity || !formData.unitPrice) {
            toast.error(lang === "ar" ? "يرجى ملء جميع الحقول المطلوبة" : "Please fill all required fields")
            return
        }
        if (formData.paymentStatus === "PAID" && !formData.paymentMethod) {
            toast.error(lang === "ar" ? "اختر طريقة الدفع" : "Select a payment method")
            return
        }
        if (formData.paymentStatus === "PAID" && !formData.transactionRef?.trim()) {
            toast.error(
                lang === "ar" ? "أدخل رقم العملية أو المرجع" : "Enter the transaction / reference number"
            )
            return
        }

        setIsSaving(true)
        try {
            const result = await adminFetch("/api/admin/purchases", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    supplierId: formData.supplierId,
                    productId: formData.productId,
                    quantity: parseInt(formData.quantity),
                    unitPrice: parseFloat(formData.unitPrice),
                    status: formData.status,
                    paymentStatus: formData.paymentStatus,
                    paymentMethod: formData.paymentStatus === "PAID" ? formData.paymentMethod : null,
                    transactionRef: formData.paymentStatus === "PAID" ? formData.transactionRef : null,
                    amountPaid:
                        formData.paymentStatus === "PAID"
                            ? parseFloat(formData.amountPaid || "0")
                            : 0,
                })
            })

            if (!result.ok) {
                toastAdminError(result.error, lang === "ar" ? "فشل تسجيل المشتريات" : "Failed to record purchase")
                return
            }
            {
                toast.success(lang === 'ar' ? "تم تسجيل المشتريات وتحديث المخزن!" : "Purchase recorded & stock updated!")
                setIsModalOpen(false)
                setFormData({
                    supplierId: "",
                    productId: "",
                    quantity: "",
                    unitPrice: "",
                    status: "COMPLETED",
                    paymentStatus: "UNPAID",
                    paymentMethod: "",
                    transactionRef: "",
                    amountPaid: "",
                })
                fetchData()
            }
        } catch (error) {
            toast.error(lang === "ar" ? "خطأ في حفظ المشتريات" : "Error saving purchase")
        } finally {
            setIsSaving(false)
        }
    }

    // Search and pagination happen on the server (Phase 3). Totals
    // come from the server summary so cards stay whole-ledger honest
    // while only one page is loaded.
    const filteredPurchases = purchases

    const totalStockValue = summaryTotalValue
    const totalStockUnits =
        summaryStockUnits ??
        products.reduce((acc, p) => acc + (Number(p.stock) || 0), 0)

    const purchasesByDate = [...purchases].sort(
        (a, b) => new Date(b.purchaseDate).getTime() - new Date(a.purchaseDate).getTime()
    )

    const valueBySupplier = summaryBySupplier.reduce<
        Record<string, { name: string; total: number; count: number }>
    >((acc, entry) => {
        const id = entry.supplierId || "unknown"
        acc[id] = {
            name: entry.name || (lang === "ar" ? "غير معروف" : "Unknown"),
            total: entry.total,
            count: entry.count,
        }
        return acc
    }, {})

    const productsByStock = [...products].sort((a, b) => (Number(b.stock) || 0) - (Number(a.stock) || 0))

    const batchTotal =
        formData.quantity &&
        formData.unitPrice &&
        !Number.isNaN(parseFloat(formData.quantity)) &&
        !Number.isNaN(parseFloat(formData.unitPrice))
            ? parseFloat(formData.quantity) * parseFloat(formData.unitPrice)
            : 0
    const amountPaidPreview =
        formData.paymentStatus === "PAID" ? parseFloat(formData.amountPaid || "0") || 0 : 0
    const remainingPreview = Math.max(0, batchTotal - amountPaidPreview)

    return (
        <div className="space-y-8 w-full">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'المشتريات والمخزن' : 'Stock & Purchases'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'سجل مشترياتك من الموردين وزود مخزون المنتجات.' : 'Record supplies and automatically update your inventory.'}</p>
                </div>
                <Button
                    onClick={() => setIsModalOpen(true)}
                    className="bg-[#0066FF] hover:bg-blue-600 text-primary-foreground border-none rounded-2xl h-12 px-6 flex items-center gap-2 group font-black shadow-lg shadow-blue-500/20 transition-all font-inter"
                >
                    <Plus className="w-5 h-5 text-primary-foreground transition-transform group-hover:rotate-90" />
                    {lang === 'ar' ? 'توريد جديد' : 'New Supply'}
                </Button>
            </div>

            {/* Quick Stats, clickable detail modals */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-inter w-full">
                <Button variant="bare"
                    type="button"
                    onClick={() => setDetailModal("operations")}
                    className="p-6 rounded-3xl bg-secondary border border-border flex items-center gap-4 group hover:border-blue-600/30 transition-all text-start w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                >
                    <div className="w-12 h-12 rounded-2xl bg-blue-600/10 flex items-center justify-center border border-blue-600/20">
                        <Warehouse className="w-6 h-6 text-blue-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-2xl font-black">{total}</p>
                        <p className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'عمليات التوريد' : 'Supply Operations'}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1 font-bold">{lang === 'ar' ? 'اضغط للتفاصيل' : 'Click for details'}</p>
                    </div>
                </Button>
                <Button variant="bare"
                    type="button"
                    onClick={() => setDetailModal("value")}
                    className="p-6 rounded-3xl bg-secondary border border-border flex items-center gap-4 group hover:border-emerald-600/30 transition-all text-start w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                >
                    <div className="w-12 h-12 rounded-2xl bg-emerald-600/10 flex items-center justify-center border border-emerald-600/20">
                        <BarChart3 className="w-6 h-6 text-emerald-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-2xl font-black">{totalStockValue.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} <span className="text-xs text-muted-foreground font-bold">{currencyLabel(lang)}</span></p>
                        <p className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'إجمالي قيمة المشتريات (كل الوقت)' : 'Total Purchase Value (all time)'}</p>
                        <p className="text-[10px] text-amber-500 mt-1 font-bold">{lang === 'ar' ? 'المستحق للموردين' : 'Still owed to suppliers'}: {summaryUnpaidRemaining.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} {currencyLabel(lang)}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1 font-bold">{lang === 'ar' ? 'اضغط للتفاصيل' : 'Click for details'}</p>
                    </div>
                </Button>
                <Button variant="bare"
                    type="button"
                    onClick={() => setDetailModal("stock")}
                    className="p-6 rounded-3xl bg-secondary border border-border flex items-center gap-4 group hover:border-orange-600/30 transition-all text-start w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                >
                    <div className="w-12 h-12 rounded-2xl bg-orange-600/10 flex items-center justify-center border border-orange-600/20">
                        <Package className="w-6 h-6 text-orange-500" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-2xl font-black">{totalStockUnits}</p>
                        <p className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'إجمالي القطع بالمخزن' : 'Total Stock Units'}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1 font-bold">{lang === 'ar' ? 'اضغط للتفاصيل' : 'Click for details'}</p>
                    </div>
                </Button>
            </div>

            {/* Table */}
            <div className="bg-secondary border border-border rounded-3xl overflow-hidden shadow-none">
                <div className="p-6 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4 bg-muted/30">
                    <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input aria-label={lang === 'ar' ? "ابحث عن منتج أو مورد..." : "Search product or supplier..."} variant="bare"
                            type="text"
                            placeholder={lang === 'ar' ? "ابحث عن منتج أو مورد..." : "Search product or supplier..."}
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setPage(1) }}
                            className="w-full bg-popover border border-border rounded-2xl py-3 pl-12 pr-4 text-sm focus:border-blue-600 outline-none transition-all"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-start">
                        <thead>
                            <tr className="border-b border-border bg-card/50">
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'التفاصيل' : 'Details'}</th>
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'المورد' : 'Supplier'}</th>
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'الكمية' : 'Qty'}</th>
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'التكلفة' : 'Cost'}</th>
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'الدفع' : 'Payment'}</th>
                                <th className="px-6 py-4 text-end text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50 font-inter">
                            {isLoading ? (
                                Array(5).fill(0).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan={6} className="px-6 py-8 h-16 bg-white/5" />
                                    </tr>
                                ))
                            ) : filteredPurchases.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-20 text-center text-muted-foreground italic">
                                        {lang === 'ar' ? 'لا يوجد سجلات توريد' : 'No supply records found'}
                                    </td>
                                </tr>
                            ) : (
                                filteredPurchases.map((p) => (
                                    <tr key={p.id} className="hover:bg-accent/50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-orange-600/10 border border-orange-600/20 flex items-center justify-center">
                                                    <Package className="w-5 h-5 text-orange-500" />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-foreground text-sm">{lang === 'ar' ? p.product?.nameAr || p.product?.name : p.product?.name}</p>
                                                    <p className="text-[10px] text-muted-foreground uppercase tracking-tight">Supply Record #{p.id.slice(-6).toUpperCase()}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <Truck className="w-3.5 h-3.5 text-muted-foreground" />
                                                <span className="text-sm text-zinc-300">{p.supplier?.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold text-emerald-500">
                                            +{p.quantity} Units
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-sm font-black text-foreground">{p.totalPrice?.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} {currencyLabel(lang)}</p>
                                            <p className="text-[9px] text-muted-foreground/60 uppercase">@{p.unitPrice} each</p>
                                        </td>
                                        <td className="px-6 py-4">
                                            {(p.paymentStatus || "UNPAID") === "PAID" ? (
                                                <div className="space-y-0.5">
                                                    <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[9px] font-black uppercase">
                                                        {lang === "ar" ? "مدفوع" : "Paid"}
                                                    </span>
                                                    <p className="text-[10px] text-muted-foreground">
                                                        {paymentMethodLabel(p.paymentMethod, lang)}
                                                        {p.transactionRef ? ` · #${String(p.transactionRef).slice(0, 12)}` : ""}
                                                    </p>
                                                    <p className="text-[10px] text-muted-foreground">
                                                        {lang === "ar" ? "دفع" : "Paid"}{" "}
                                                        {purchasePaidDisplay(p).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} ·{" "}
                                                        {lang === "ar" ? "متبقي" : "Due"}{" "}
                                                        {purchaseDueDisplay(p).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                                    </p>
                                                </div>
                                            ) : (
                                                <span className="inline-flex px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[9px] font-black uppercase">
                                                    {lang === "ar" ? "غير مدفوع" : "Unpaid"}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <div className="flex flex-col items-end">
                                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[9px] font-black uppercase mb-1">
                                                    <CheckCircle2 className="w-2.5 h-2.5" /> {statusLabel(p.status, lang)}
                                                </div>
                                                <p className="text-[10px] text-muted-foreground/60 flex items-center gap-1">
                                                    <Calendar className="w-2.5 h-2.5" />
                                                    {new Date(p.purchaseDate).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal */}
            <AdminPagination
                page={page}
                totalPages={totalPages}
                total={total}
                lang={lang}
                onPageChange={setPage}
            />
            <AnimatePresence>
                {isModalOpen && (
                    <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-6 backdrop-blur-xl bg-black/80 font-inter">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="w-full max-w-3xl bg-popover border border-border rounded-[2.5rem] shadow-none overflow-hidden max-h-[92vh] overflow-y-auto"
                        >
                            <form onSubmit={handleSubmit} className="p-8 space-y-6">
                                <div className="flex items-start justify-between gap-4 mb-4">
                                    <div className="flex items-start gap-3 min-w-0 flex-1">
                                        <div className="w-12 h-12 shrink-0 rounded-2xl bg-[#0066FF]/10 flex items-center justify-center border border-[#0066FF]/20">
                                            <Warehouse className="w-6 h-6 text-[#0066FF]" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <h2 className="text-2xl font-black leading-tight">{lang === 'ar' ? 'تسجيل توريد جديد' : 'New Supply Entry'}</h2>
                                            <p className="text-xs text-muted-foreground/60 mt-1">{lang === 'ar' ? 'تحديث المخزن فوراً بعد الحفظ' : 'Instant stock update upon saving'}</p>
                                            <Link
                                                href="/admin/products/new"
                                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0066FF] hover:text-blue-300 transition-colors mt-2"
                                            >
                                                <Plus className="w-3 h-3 shrink-0" />
                                                {lang === "ar" ? "منتج جديد؟ أضف من هنا" : "New product? Add it here"}
                                            </Link>
                                        </div>
                                    </div>
                                    <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" type="button" onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent/50 rounded-xl transition-all shrink-0">
                                        <X className="w-6 h-6" />
                                    </Button>
                                </div>

                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="purchases-field-1" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                <Truck className="w-3 h-3" /> {lang === 'ar' ? 'اختر المورد' : 'Select Supplier'}
                                            </Label>
                                            <NativeSelect id="purchases-field-1"
                                                required
                                                value={formData.supplierId}
                                                onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
                                                className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm appearance-none cursor-pointer"
                                            >
                                                <option value="" className="bg-background">{lang === 'ar' ? '-- اختر المورد --' : '-- Choose Supplier --'}</option>
                                                {suppliers.map(s => <option key={s.id} value={s.id} className="bg-background">{s.name}</option>)}
                                            </NativeSelect>
                                        </div>
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="purchases-field-2" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                <Package className="w-3 h-3" /> {lang === 'ar' ? 'المنتج' : 'Product'}
                                            </Label>
                                            <NativeSelect id="purchases-field-2"
                                                required
                                                value={formData.productId}
                                                onChange={(e) => setFormData({ ...formData, productId: e.target.value })}
                                                className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm appearance-none cursor-pointer"
                                            >
                                                <option value="" className="bg-background">{lang === 'ar' ? '-- اختر المنتج --' : '-- Choose Product --'}</option>
                                                {products.map(p => <option key={p.id} value={p.id} className="bg-background">{lang === 'ar' ? p.nameAr || p.name : p.name}</option>)}
                                            </NativeSelect>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="purchases-field-3" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                <ArrowUpRight className="w-3 h-3" /> {lang === 'ar' ? 'الكمية الموردة' : 'Supplied Quantity'}
                                            </Label>
                                            <Input variant="bare" id="purchases-field-3"
                                                required
                                                type="number"
                                                min="1"
                                                value={formData.quantity}
                                                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                                                className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm font-black"
                                                placeholder="0"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="purchases-field-4" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                <DollarSign className="w-3 h-3" /> {lang === 'ar' ? 'سعر الشراء للقطعة' : 'Purchase Price / Unit'}
                                            </Label>
                                            <Input variant="bare" id="purchases-field-4"
                                                required
                                                type="number"
                                                step="0.01"
                                                value={formData.unitPrice}
                                                onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                                                className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm font-black text-emerald-500"
                                                placeholder="0.00"
                                            />
                                        </div>
                                    </div>

                                    {formData.quantity && formData.unitPrice && (
                                        <div className="p-6 rounded-3xl bg-[#0066FF]/5 border border-[#0066FF]/20 flex items-center justify-between">
                                            <span className="text-xs font-black uppercase text-muted-foreground">{lang === 'ar' ? 'إجمالي تكلفة الشروه' : 'Total Batch Cost'}</span>
                                            <span className="text-xl font-black text-[#0066FF]">{batchTotal.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} {currencyLabel(lang)}</span>
                                        </div>
                                    )}

                                    <div className="p-5 rounded-3xl bg-secondary border border-border space-y-4">
                                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                            <Wallet className="w-3.5 h-3.5" />
                                            {lang === "ar" ? "حالة الدفع للمورد" : "Payment to supplier"}
                                        </p>
                                        <div className="flex flex-wrap gap-2">
                                            <Button variant="bare"
                                                type="button"
                                                onClick={() =>
                                                    setFormData((fd) => ({
                                                        ...fd,
                                                        paymentStatus: "UNPAID",
                                                        paymentMethod: "",
                                                        transactionRef: "",
                                                        amountPaid: "",
                                                    }))
                                                }
                                                className={`flex-1 min-w-[120px] rounded-2xl py-3 px-4 text-sm font-black transition-all border ${
                                                    formData.paymentStatus === "UNPAID"
                                                        ? "bg-amber-500/20 border-amber-500/40 text-amber-300"
                                                        : "bg-background border-border text-muted-foreground hover:border-border"
                                                }`}
                                            >
                                                {lang === "ar" ? "لم أدفع بعد" : "Not paid yet"}
                                            </Button>
                                            <Button variant="bare"
                                                type="button"
                                                onClick={() => setFormData((fd) => ({ ...fd, paymentStatus: "PAID" }))}
                                                className={`flex-1 min-w-[120px] rounded-2xl py-3 px-4 text-sm font-black transition-all border ${
                                                    formData.paymentStatus === "PAID"
                                                        ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                                                        : "bg-background border-border text-muted-foreground hover:border-border"
                                                }`}
                                            >
                                                {lang === "ar" ? "تم الدفع" : "Paid"}
                                            </Button>
                                        </div>

                                        {formData.paymentStatus === "PAID" && (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-border">
                                                <div className="space-y-2 md:col-span-2">
                                                    <Label variant="bare" htmlFor="purchases-field-5" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                        {lang === "ar" ? "طريقة الدفع" : "Payment method"}
                                                    </Label>
                                                    <NativeSelect id="purchases-field-5"
                                                        required={formData.paymentStatus === "PAID"}
                                                        value={formData.paymentMethod}
                                                        onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                                                        className="w-full bg-card border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm appearance-none cursor-pointer"
                                                    >
                                                        <option value="" className="bg-background">
                                                            {lang === "ar" ? "-- اختر الطريقة --" : "-- Select method --"}
                                                        </option>
                                                        {PAYMENT_METHODS.map((m) => (
                                                            <option key={m} value={m} className="bg-background">
                                                                {paymentMethodLabel(m, lang)}
                                                            </option>
                                                        ))}
                                                    </NativeSelect>
                                                </div>
                                                <div className="space-y-2 md:col-span-2">
                                                    <Label variant="bare" htmlFor="purchases-field-6" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                        <Hash className="w-3 h-3" />
                                                        {lang === "ar" ? "رقم العملية / المرجع" : "Transaction / reference #"}
                                                        <span className="text-red-400">*</span>
                                                    </Label>
                                                    <Input variant="bare" id="purchases-field-6"
                                                        type="text"
                                                        required
                                                        value={formData.transactionRef}
                                                        onChange={(e) => setFormData({ ...formData, transactionRef: e.target.value })}
                                                        className="w-full bg-card border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm"
                                                        placeholder={
                                                            lang === "ar"
                                                                ? "مثال: INST-2025-88421"
                                                                : "e.g. INST-2025-88421"
                                                        }
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label variant="bare" htmlFor="purchases-field-7" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                        <DollarSign className="w-3 h-3" />
                                                        {lang === "ar" ? "المبلغ المدفوع" : "Amount paid"}
                                                    </Label>
                                                    <Input variant="bare" id="purchases-field-7"
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={formData.amountPaid}
                                                        onChange={(e) => setFormData({ ...formData, amountPaid: e.target.value })}
                                                        className="w-full bg-card border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm font-black text-emerald-400"
                                                        placeholder="0.00"
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label variant="bare" id="purchases-field-8-label" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                        {lang === "ar" ? "المتبقي علينا" : "Remaining due"}
                                                    </Label>
                                                    <div aria-labelledby="purchases-field-8-label" role="group" className="w-full bg-card border border-border rounded-2xl py-4 px-6 text-sm font-black text-amber-400">
                                                        {batchTotal > 0 ? remainingPreview.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US') : "-"} {currencyLabel(lang)}
                                                    </div>
                                                    <p className="text-[9px] text-muted-foreground/60">
                                                        {lang === "ar"
                                                            ? "يُحسب تلقائياً: إجمالي الشحنة − المدفوع"
                                                            : "Auto: batch total − amount paid"}
                                                    </p>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-4 rounded-2xl bg-orange-500/5 border border-orange-500/20 flex gap-3">
                                        <AlertCircle className="w-5 h-5 text-orange-500 shrink-0" />
                                        <p className="text-[11px] text-orange-500/80 leading-relaxed font-bold">
                                            {lang === 'ar' ? 'انتبه: بعد الحفظ سيتم إضافة هذه الكمية مباشرة إلى مخزون المنتج الحالي ولا يمكن التراجع تلقائياً.' : "Warning: Once saved, this quantity will be added immediately to the product's current stock."}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex gap-4 pt-4">
                                    <Button
                                        type="submit"
                                        disabled={isSaving}
                                        className="flex-1 bg-[#0066FF] hover:bg-blue-500 text-foreground rounded-2xl h-16 font-black shadow-xl shadow-blue-600/20 disabled:opacity-50"
                                    >
                                        {isSaving ? <Loader2 className="w-6 h-6 animate-spin mx-auto" /> : (lang === 'ar' ? 'حفظ وتحديث المخزن' : 'Save & Update Stock')}
                                    </Button>
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-8 rounded-2xl bg-secondary text-muted-foreground/70 hover:text-foreground transition-all font-bold"
                                    >
                                        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                    </Button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Detail popups for stat cards */}
            <AnimatePresence>
                {detailModal && (
                    <div
                        className="fixed inset-0 z-100 flex items-center justify-center p-4 md:p-6 backdrop-blur-xl bg-black/80 font-inter"
                        onClick={() => setDetailModal(null)}
                        role="presentation"
                    >
                        <motion.div
                            initial={{ scale: 0.96, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.96, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-popover border border-border rounded-4xl shadow-none overflow-hidden"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="purchases-detail-title"
                        >
                            <div className="shrink-0 flex items-start justify-between gap-4 p-6 md:p-8 pb-4 border-b border-border">
                                <div className="flex items-start gap-3 min-w-0">
                                    {detailModal === "operations" && (
                                        <div className="w-12 h-12 rounded-2xl bg-blue-600/10 flex items-center justify-center border border-blue-600/20 shrink-0">
                                            <Warehouse className="w-6 h-6 text-blue-500" />
                                        </div>
                                    )}
                                    {detailModal === "value" && (
                                        <div className="w-12 h-12 rounded-2xl bg-emerald-600/10 flex items-center justify-center border border-emerald-600/20 shrink-0">
                                            <BarChart3 className="w-6 h-6 text-emerald-500" />
                                        </div>
                                    )}
                                    {detailModal === "stock" && (
                                        <div className="w-12 h-12 rounded-2xl bg-orange-600/10 flex items-center justify-center border border-orange-600/20 shrink-0">
                                            <Package className="w-6 h-6 text-orange-500" />
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <h2 id="purchases-detail-title" className="text-xl md:text-2xl font-black text-white leading-tight">
                                            {detailModal === "operations" &&
                                                (lang === "ar" ? "تفاصيل عمليات التوريد" : "Supply operations detail")}
                                            {detailModal === "value" &&
                                                (lang === "ar" ? "تفصيل قيمة المشتريات" : "Purchase value breakdown")}
                                            {detailModal === "stock" &&
                                                (lang === "ar" ? "المخزون حسب المنتج" : "Stock by product")}
                                        </h2>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {detailModal === "operations" &&
                                                (lang === "ar"
                                                    ? `إجمالي ${purchases.length} عملية، مرتبة من الأحدث`
                                                    : `${purchases.length} total, newest first`)}
                                            {detailModal === "value" &&
                                                (lang === "ar"
                                                    ? "كل عمليات الشراء المسجلة + ملخص حسب المورد"
                                                    : "All recorded purchases + summary by supplier")}
                                            {detailModal === "stock" &&
                                                (lang === "ar"
                                                    ? `إجمالي الوحدات: ${totalStockUnits}`
                                                    : `Total units across catalog: ${totalStockUnits}`)}
                                        </p>
                                    </div>
                                </div>
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setDetailModal(null)}
                                    className="p-2 hover:bg-accent/50 rounded-xl transition-all shrink-0 text-muted-foreground/70 hover:text-white"
                                    aria-label={lang === "ar" ? "إغلاق" : "Close"}
                                >
                                    <X className="w-6 h-6" />
                                </Button>
                            </div>

                            <div className="flex-1 min-h-0 overflow-y-auto p-6 md:p-8 pt-4">
                                {detailModal === "operations" && (
                                    <>
                                        {purchasesByDate.length === 0 ? (
                                            <p className="text-center text-muted-foreground py-12 italic">
                                                {lang === "ar" ? "لا توجد عمليات توريد بعد." : "No supply operations yet."}
                                            </p>
                                        ) : (
                                            <div className="overflow-x-auto rounded-2xl border border-border">
                                                <table className="w-full text-start text-sm">
                                                    <thead>
                                                        <tr className="border-b border-border bg-muted/40">
                                                            <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "المنتج" : "Product"}
                                                            </th>
                                                            <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "المورد" : "Supplier"}
                                                            </th>
                                                            <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "الكمية" : "Qty"}
                                                            </th>
                                                            <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "الإجمالي" : "Total"}
                                                            </th>
                                                            <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "الدفع" : "Pay"}
                                                            </th>
                                                            <th className="px-4 py-3 text-end text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "التاريخ" : "Date"}
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-border">
                                                        {purchasesByDate.map((p) => (
                                                            <tr key={p.id} className="hover:bg-accent/40">
                                                                <td className="px-4 py-3 font-bold text-foreground">
                                                                    {lang === "ar" ? p.product?.nameAr || p.product?.name : p.product?.name}
                                                                </td>
                                                                <td className="px-4 py-3 text-zinc-300">{p.supplier?.name}</td>
                                                                <td className="px-4 py-3 font-bold text-emerald-500">+{p.quantity}</td>
                                                                <td className="px-4 py-3 font-black text-white">
                                                                    {(p.totalPrice || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} {currencyLabel(lang)}
                                                                </td>
                                                                <td className="px-4 py-3 text-muted-foreground/70 text-xs">
                                                                    {(p.paymentStatus || "UNPAID") === "PAID" ? (
                                                                        <>
                                                                            <span className="text-emerald-400 font-bold">
                                                                                {paymentMethodLabel(p.paymentMethod, lang)}
                                                                            </span>
                                                                            {p.transactionRef ? (
                                                                                <span className="block text-muted-foreground truncate max-w-[140px]">
                                                                                    #{p.transactionRef}
                                                                                </span>
                                                                            ) : null}
                                                                            <span className="block text-[10px] text-muted-foreground">
                                                                                {purchasePaidDisplay(p).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} /{" "}
                                                                                {purchaseDueDisplay(p).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}{" "}
                                                                                {lang === "ar" ? "متبقي" : "due"}
                                                                            </span>
                                                                        </>
                                                                    ) : (
                                                                        <span className="text-amber-500/90 font-bold">
                                                                            {lang === "ar" ? "غير مدفوع" : "Unpaid"}
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-3 text-end text-muted-foreground text-xs">
                                                                    {new Date(p.purchaseDate).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </>
                                )}

                                {detailModal === "value" && (
                                    <>
                                        <div className="mb-6 p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                            <span className="text-xs font-black uppercase text-muted-foreground">
                                                {lang === "ar" ? "إجمالي قيمة كل المشتريات" : "Grand total (all purchases)"}
                                            </span>
                                            <span className="text-2xl font-black text-emerald-400">
                                                {totalStockValue.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} {currencyLabel(lang)}
                                            </span>
                                        </div>
                                        {purchasesByDate.length === 0 ? (
                                            <p className="text-center text-muted-foreground py-8 italic">
                                                {lang === "ar" ? "لا بيانات مشتريات." : "No purchase data."}
                                            </p>
                                        ) : (
                                            <>
                                                <h3 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-3">
                                                    {lang === "ar" ? "حسب المورد" : "By supplier"}
                                                </h3>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                                                    {Object.entries(valueBySupplier).map(([id, row]) => (
                                                        <div
                                                            key={id}
                                                            className="p-4 rounded-xl bg-secondary border border-border flex justify-between items-center gap-2"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-foreground truncate">{row.name}</p>
                                                                <p className="text-[10px] text-muted-foreground/60">
                                                                    {row.count}{" "}
                                                                    {lang === "ar"
                                                                        ? row.count === 1
                                                                            ? "عملية"
                                                                            : "عمليات"
                                                                        : row.count === 1
                                                                          ? "operation"
                                                                          : "operations"}
                                                                </p>
                                                            </div>
                                                            <p className="text-sm font-black text-emerald-400 shrink-0">
                                                                {row.total.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} {currencyLabel(lang)}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                                <h3 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-3">
                                                    {lang === "ar" ? "كل العمليات" : "Every line item"}
                                                </h3>
                                                <div className="overflow-x-auto rounded-2xl border border-border">
                                                    <table className="w-full text-start text-sm">
                                                        <thead>
                                                            <tr className="border-b border-border bg-muted/40">
                                                                <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                    {lang === "ar" ? "المنتج" : "Product"}
                                                                </th>
                                                                <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                    {lang === "ar" ? "المورد" : "Supplier"}
                                                                </th>
                                                                <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                    Qty
                                                                </th>
                                                                <th className="px-4 py-3 text-end text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                    {lang === "ar" ? "المبلغ" : "Amount"}
                                                                </th>
                                                                <th className="px-4 py-3 text-end text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                    {lang === "ar" ? "المدفوع" : "Paid"}
                                                                </th>
                                                                <th className="px-4 py-3 text-end text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                    {lang === "ar" ? "المتبقي" : "Due"}
                                                                </th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-border">
                                                            {purchasesByDate.map((p) => (
                                                                <tr key={p.id} className="hover:bg-accent/40">
                                                                    <td className="px-4 py-3 font-bold text-foreground">
                                                                        {lang === "ar" ? p.product?.nameAr || p.product?.name : p.product?.name}
                                                                    </td>
                                                                    <td className="px-4 py-3 text-zinc-300">{p.supplier?.name}</td>
                                                                    <td className="px-4 py-3 text-muted-foreground">{p.quantity}</td>
                                                                    <td className="px-4 py-3 text-end font-black text-white">
                                                                        {(p.totalPrice || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')} {currencyLabel(lang)}
                                                                    </td>
                                                                    <td className="px-4 py-3 text-end text-emerald-400 font-bold">
                                                                        {purchasePaidDisplay(p).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                                                    </td>
                                                                    <td className="px-4 py-3 text-end text-amber-400/90 font-bold">
                                                                        {purchaseDueDisplay(p).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </>
                                        )}
                                    </>
                                )}

                                {detailModal === "stock" && (
                                    <>
                                        {productsByStock.length === 0 ? (
                                            <p className="text-center text-muted-foreground py-12 italic">
                                                {lang === "ar" ? "لا توجد منتجات." : "No products in catalog."}
                                            </p>
                                        ) : (
                                            <div className="overflow-x-auto rounded-2xl border border-border">
                                                <table className="w-full text-start text-sm">
                                                    <thead>
                                                        <tr className="border-b border-border bg-muted/40">
                                                            <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "المنتج" : "Product"}
                                                            </th>
                                                            <th className="px-4 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "التصنيف" : "Category"}
                                                            </th>
                                                            <th className="px-4 py-3 text-end text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                                                                {lang === "ar" ? "المخزون" : "Stock"}
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-border">
                                                        {productsByStock.map((p) => (
                                                            <tr key={p.id} className="hover:bg-accent/40">
                                                                <td className="px-4 py-3 font-bold text-foreground">
                                                                    {lang === "ar" ? p.nameAr || p.name : p.name}
                                                                </td>
                                                                <td className="px-4 py-3 text-muted-foreground text-xs uppercase">
                                                                    {p.category || "-"}
                                                                </td>
                                                                <td className="px-4 py-3 text-end font-black text-orange-400">
                                                                    {Number(p.stock) || 0}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            <div className="shrink-0 p-4 md:px-8 border-t border-border bg-muted/20">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="w-full rounded-2xl border-border h-12 font-bold"
                                    onClick={() => setDetailModal(null)}
                                >
                                    {lang === "ar" ? "إغلاق" : "Close"}
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}
