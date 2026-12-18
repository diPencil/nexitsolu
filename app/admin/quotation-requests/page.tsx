"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Search, Loader2, X, Mail, Phone, Eye, CheckCircle2, Clock, Inbox, FileText, Building2 } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import { Button } from "@/components/ui/actions/button"
import { Input } from "@/components/ui/forms/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/forms/select"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Label } from "@/components/ui/forms/label"

/**
 * Phase 2 (A-01, C-02): quotation request leads, following the
 * contact-messages and managed-it card and modal pattern. Leads are
 * reviewed, quoted, converted to a real quotation, or closed.
 * There is no delete: sales history is kept.
 */

const STATUS_LABELS: Record<string, { en: string; ar: string }> = {
    PENDING: { en: "New", ar: "جديد" },
    REVIEWED: { en: "Reviewed", ar: "تمت المراجعة" },
    QUOTED: { en: "Quoted", ar: "تم التسعير" },
    CONVERTED: { en: "Converted", ar: "تم التحويل" },
    CLOSED: { en: "Closed", ar: "مغلق" },
}

const NEXT_STATUSES: Record<string, string[]> = {
    PENDING: ["REVIEWED", "QUOTED", "CLOSED"],
    REVIEWED: ["PENDING", "QUOTED", "CLOSED"],
    QUOTED: ["REVIEWED", "CLOSED"],
    CONVERTED: [],
    CLOSED: ["PENDING", "REVIEWED"],
}

export default function AdminQuotationRequests() {
    const { lang } = useLanguage()
    const ar = lang === "ar"
    const [requests, setRequests] = useState<any[]>([])
    const [customers, setCustomers] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [statusFilter, setStatusFilter] = useState("ALL")
    const [active, setActive] = useState<any>(null)
    const [converting, setConverting] = useState(false)
    const [convertCustomer, setConvertCustomer] = useState("")
    const [convertPrice, setConvertPrice] = useState("")
    const [isSaving, setIsSaving] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchRequests()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, search, statusFilter])

    const fetchRequests = async () => {
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (statusFilter !== "ALL") params.set("status", statusFilter)
            if (search.trim()) params.set("search", search.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/quotation-requests?${params.toString()}`
            )
            if (!result.ok || !result.data) {
                setRequests([])
                setTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل القائمة" : "Failed to load the list")
                return
            }
            setRequests(ensureArray(result.data.items))
            setTotal(result.data.total ?? 0)
            setTotalPages(result.data.totalPages ?? 1)
            const summary = result.data.summary as { allCount?: number } | undefined
            setAllCount(summary?.allCount ?? result.data.total ?? 0)
        } finally {
            setIsLoading(false)
        }
    }

    const fetchCustomers = async () => {
        const result = await adminFetch<unknown[]>("/api/admin/customers")
        if (result.ok) {
            setCustomers(
                ensureArray<any>(result.data).filter((c) => c.role !== "ADMIN")
            )
        }
    }

    useEffect(() => {
        fetchRequests()
        fetchCustomers()
    }, [])

    const openDetail = async (row: any) => {
        setActive(row)
        setConverting(false)
        setConvertPrice("")
        const match = customers.find(
            (c) => c.email?.toLowerCase() === row.email?.toLowerCase()
        )
        setConvertCustomer(row.userId || match?.id || "")
        if (row.status === "PENDING") {
            updateStatus(row.id, "REVIEWED", true)
        }
        const result = await adminFetch<any>(`/api/admin/quotation-requests?id=${row.id}`)
        if (result.ok && result.data) {
            setActive((prev: any) =>
                prev?.id === row.id ? { ...result.data, status: prev.status } : prev
            )
        }
    }

    const updateStatus = async (id: string, status: string, silent = false) => {
        const result = await adminFetch<any>("/api/admin/quotation-requests", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id, status }),
        })
        if (!result.ok) {
            toastAdminError(result.error, ar ? "فشل تحديث الحالة" : "Failed to update status")
            return false
        }
        setRequests((prev) =>
            prev.map((r) => (r.id === id ? { ...r, status } : r))
        )
        setActive((prev: any) =>
            prev?.id === id ? { ...prev, status } : prev
        )
        if (!silent) {
            toast.success(ar ? "تم تحديث الحالة" : `Status updated to ${STATUS_LABELS[status]?.en || status}`)
        }
        return true
    }

    const handleConvert = async () => {
        if (!active) return
        const price = Number(convertPrice)
        if (!convertPrice || Number.isNaN(price) || price < 0) {
            toast.error(ar ? "أدخل مبلغ عرض السعر بالجنيه" : "Enter the quotation amount in EGP")
            return
        }
        setIsSaving(true)
        try {
            const result = await adminFetch<any>("/api/admin/quotation-requests/convert", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: active.id,
                    userId: convertCustomer || undefined,
                    items: [
                        {
                            description: active.service || (ar ? "الخدمة المطلوبة" : "Requested service"),
                            price,
                            quantity: 1,
                        },
                    ],
                }),
            })
            if (!result.ok) {
                toastAdminError(result.error, ar ? "فشل التحويل" : "Conversion failed")
                return
            }
            const quotationNo = result.data?.quotation?.quotationNo
            toast.success(
                ar
                    ? `تم إنشاء عرض السعر ${quotationNo || ""}`
                    : `Quotation ${quotationNo || ""} created`
            )
            setConverting(false)
            setRequests((prev) =>
                prev.map((r) =>
                    r.id === active.id ? { ...r, status: "CONVERTED" } : r
                )
            )
            setActive((prev: any) => ({ ...prev, status: "CONVERTED" }))
            fetchRequests()
        } finally {
            setIsSaving(false)
        }
    }

    // Search, status filter, and pagination happen on the server (Phase 3).
    const filtered = requests
    const newCount = requests.filter((r) => r.status === "PENDING").length

    const statusColors: Record<string, string> = {
        PENDING: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
        REVIEWED: "bg-blue-500/10 text-blue-500 border-blue-500/20",
        QUOTED: "bg-purple-500/10 text-purple-500 border-purple-500/20",
        CONVERTED: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
        CLOSED: "bg-muted text-muted-foreground border-border",
    }

    return (
        <div className="space-y-8 pb-32">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">
                        {ar ? "طلبات عروض الأسعار" : "Quotation Requests"}
                    </h1>
                    <p className="text-muted-foreground">
                        {ar
                            ? "طلبات عروض الأسعار الواردة من الموقع. راجعها وحوّلها إلى عروض سعر حقيقية."
                            : "Quotation leads from the website. Review them and convert them into real quotations."}
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="hidden sm:flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-2xl">
                        <Inbox className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{newCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">
                            {ar ? "جديد" : "new"}
                        </span>
                    </div>
                    <div className="hidden sm:flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-2xl">
                        <FileText className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{allCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">
                            {ar ? "طلب" : "requests"}
                        </span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className="absolute top-4 start-5 w-5 h-5 text-muted-foreground" />
                    <Input
                        type="text"
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                        placeholder={ar ? "ابحث بالاسم، الإيميل، الشركة أو الخدمة..." : "Search by name, email, company or service..."}
                        aria-label={ar ? "بحث" : "Search"}
                        className="w-full bg-card border border-border shadow-lg h-auto py-4 ps-14 pe-6 text-sm rounded-2xl"
                    />
                </div>
                <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1) }} dir={ar ? "rtl" : "ltr"}>
                    <SelectTrigger
                        aria-label={ar ? "تصفية حسب الحالة" : "Filter by status"}
                        className="bg-card border-border rounded-2xl h-auto py-4 px-5 text-sm min-w-44"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">{ar ? "كل الحالات" : "All statuses"}</SelectItem>
                        {Object.keys(STATUS_LABELS).map((status) => (
                            <SelectItem key={status} value={status}>
                                {ar ? STATUS_LABELS[status].ar : STATUS_LABELS[status].en}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {isLoading ? (
                <div className="py-20 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto" />
                </div>
            ) : filtered.length === 0 ? (
                <div className="py-20 text-center bg-card rounded-4xl border border-border text-muted-foreground font-bold uppercase tracking-widest text-xs">
                    {ar ? "لا توجد طلبات" : "No quotation requests found"}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filtered.map((row, i) => (
                        <motion.div
                            key={row.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className="p-8 rounded-[2.5rem] bg-card border border-border hover:border-[#0066FF]/50 transition-all group overflow-hidden relative"
                        >
                            <div className="absolute -right-20 -top-20 w-64 h-64 bg-[#0066FF]/10 blur-[100px] rounded-full pointer-events-none group-hover:bg-[#0066FF]/20 transition-all" />
                            <div className="absolute inset-px border border-border rounded-[2.45rem] pointer-events-none z-20" />
                            <div className="relative z-30">
                                <div className="flex justify-between items-start mb-6">
                                    <span className={`text-[10px] px-3 py-1 rounded-full font-black tracking-widest uppercase border ${statusColors[row.status] || statusColors.PENDING}`}>
                                        {ar ? STATUS_LABELS[row.status]?.ar || row.status : STATUS_LABELS[row.status]?.en || row.status}
                                    </span>
                                </div>
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center font-black text-xl text-foreground border border-border shrink-0">
                                        {row.name?.[0]?.toUpperCase()}
                                    </div>
                                    <div className="overflow-hidden">
                                        <h3 className="font-bold text-lg text-foreground truncate w-full">{row.name}</h3>
                                        <p className="text-xs text-muted-foreground truncate w-full">{row.email}</p>
                                    </div>
                                </div>
                                <div className="mb-6">
                                    <p className="text-[10px] text-[#0066FF] font-black uppercase mb-1">
                                        {ar ? "الخدمة المطلوبة" : "Requested service"}
                                    </p>
                                    <p className="text-sm font-bold text-foreground truncate">
                                        {row.service || (ar ? "غير محددة" : "Not specified")}
                                    </p>
                                    {row.company && (
                                        <p className="text-xs text-muted-foreground truncate mt-1 flex items-center gap-1">
                                            <Building2 className="w-3 h-3" /> {row.company}
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-center justify-between mt-auto pt-4 border-t border-border">
                                    <p className="text-[10px] text-muted-foreground flex items-center gap-1.5 font-bold">
                                        <Clock className="w-3 h-3" />
                                        {new Date(row.createdAt).toLocaleDateString(ar ? "ar-EG" : "en-US")}
                                    </p>
                                    <Button
                                        size="icon"
                                        onClick={() => openDetail(row)}
                                        aria-label={ar ? "عرض التفاصيل" : "View details"}
                                        className="bg-[#0066FF] hover:bg-[#0066FF]/90 text-white border-none rounded-xl h-10 w-10 p-0 shadow-lg shadow-[#0066FF]/20"
                                    >
                                        <Eye className="w-4 h-4" />
                                    </Button>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            <AdminPagination
                page={page}
                totalPages={totalPages}
                total={total}
                lang={lang}
                onPageChange={setPage}
            />
            <AnimatePresence>
                {active && (
                    <div role="dialog" aria-modal="true" aria-label={ar ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-6 backdrop-blur-xl bg-black/80">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="w-full max-w-2xl bg-card border border-border rounded-4xl overflow-hidden flex flex-col max-h-[90vh]"
                        >
                            <div className="p-6 border-b border-border flex items-center justify-between bg-muted/50 shrink-0">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 rounded-2xl bg-[#0066FF]/10 flex items-center justify-center border border-[#0066FF]/20">
                                        <Inbox className="w-6 h-6 text-[#0066FF]" />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-black">
                                            {ar ? "تفاصيل الطلب" : "Request Details"}
                                        </h2>
                                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">
                                            {ar ? STATUS_LABELS[active.status]?.ar : STATUS_LABELS[active.status]?.en}
                                            {active.convertedQuotation
                                                ? `, ${active.convertedQuotation.quotationNo}`
                                                : ""}
                                        </p>
                                    </div>
                                </div>
                                <Button variant="bare"
                                    onClick={() => setActive(null)}
                                    aria-label={ar ? "إغلاق" : "Close"}
                                    className="p-3 hover:bg-muted rounded-2xl transition-all"
                                >
                                    <X className="w-6 h-6" />
                                </Button>
                            </div>

                            <div className="flex-1 p-8 overflow-y-auto min-h-0">
                                <div className="grid grid-cols-2 gap-4 border-b border-border pb-6">
                                    <div className="p-4 rounded-3xl bg-muted border border-border">
                                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">
                                            {ar ? "الاسم" : "Name"}
                                        </span>
                                        <p className="text-base font-bold text-foreground">{active.name}</p>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-muted border border-border">
                                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">
                                            {ar ? "الإيميل" : "Email"}
                                        </span>
                                        <p className="text-sm font-bold text-[#0066FF] break-all">{active.email}</p>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-muted border border-border flex items-center gap-3">
                                        <Phone className="w-4 h-4 text-[#0066FF]" />
                                        <div>
                                            <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">
                                                {ar ? "الهاتف" : "Phone"}
                                            </span>
                                            <p className="text-sm font-bold">{active.phone || "N/A"}</p>
                                        </div>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-muted border border-border flex items-center gap-3">
                                        <Building2 className="w-4 h-4 text-[#0066FF]" />
                                        <div>
                                            <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">
                                                {ar ? "الشركة" : "Company"}
                                            </span>
                                            <p className="text-sm font-bold">{active.company || "N/A"}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-6">
                                    <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-3">
                                        {ar ? "الخدمة المطلوبة" : "Requested service"}
                                    </h4>
                                    <p className="text-lg font-bold text-foreground mb-6">
                                        {active.service || (ar ? "غير محددة" : "Not specified")}
                                    </p>
                                    <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-3">
                                        {ar ? "الرسالة" : "Message"}
                                    </h4>
                                    <div className="p-6 rounded-3xl bg-muted/50 border border-border text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                                        {active.message}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-4 flex items-center gap-2">
                                        <Mail className="w-3 h-3" />
                                        {new Date(active.createdAt).toLocaleString(ar ? "ar-EG" : "en-US")}
                                    </p>
                                </div>

                                {converting && (
                                    <div className="mt-6 p-6 rounded-3xl bg-[#0066FF]/5 border border-[#0066FF]/20 space-y-4">
                                        <h4 className="font-black text-sm">
                                            {ar ? "تحويل إلى عرض سعر" : "Convert to quotation"}
                                        </h4>
                                        <p className="text-xs text-muted-foreground">
                                            {ar
                                                ? "اختر العميل وأدخل المبلغ. سيتم إنشاء عرض سعر واحد فقط من هذا الطلب."
                                                : "Pick the customer and enter the amount. Exactly one quotation is created from this request."}
                                        </p>
                                        <div className="space-y-1">
                                            <Label variant="bare" htmlFor="quotation-requests-field-5" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                                {ar ? "العميل" : "Customer"}
                                            </Label>
                                            <Select
                                                value={convertCustomer || undefined}
                                                onValueChange={setConvertCustomer}
                                                dir={ar ? "rtl" : "ltr"}
                                            >
                                                <SelectTrigger id="quotation-requests-field-5" className="w-full bg-card border-border rounded-xl h-auto py-3 px-4 text-sm">
                                                    <SelectValue placeholder={ar ? "اختر عميلاً..." : "Choose a customer..."} />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {customers.map((c) => (
                                                        <SelectItem key={c.id} value={c.id}>
                                                            {c.name} ({c.email})
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label variant="bare" htmlFor="quotation-requests-field-6" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                                {ar ? "المبلغ (ج.م)" : "Amount (EGP)"}
                                            </Label>
                                            <Input id="quotation-requests-field-6"
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                value={convertPrice}
                                                onChange={(e) => setConvertPrice(e.target.value)}
                                                placeholder="0.00"
                                                className="bg-card border-border rounded-xl h-auto py-3 px-4 text-sm"
                                            />
                                        </div>
                                        <div className="flex gap-3">
                                            <Button
                                                onClick={handleConvert}
                                                disabled={isSaving}
                                                className="flex-1 h-12 rounded-2xl bg-[#0066FF] hover:bg-[#0066FF]/90 text-white font-bold"
                                            >
                                                {isSaving ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <>
                                                        <CheckCircle2 className="w-4 h-4 me-2" />
                                                        {ar ? "إنشاء عرض السعر" : "Create quotation"}
                                                    </>
                                                )}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                onClick={() => setConverting(false)}
                                                className="h-12 rounded-2xl px-6"
                                            >
                                                {ar ? "إلغاء" : "Cancel"}
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="p-6 border-t border-border bg-muted/50 flex flex-wrap gap-3 shrink-0">
                                {(NEXT_STATUSES[active.status] || []).map((status) => (
                                    <Button variant="bare"
                                        key={status}
                                        onClick={() => updateStatus(active.id, status)}
                                        className="px-5 h-12 rounded-2xl bg-muted border border-border font-bold text-sm hover:bg-accent transition-all"
                                    >
                                        {ar ? STATUS_LABELS[status].ar : STATUS_LABELS[status].en}
                                    </Button>
                                ))}
                                {active.status !== "CONVERTED" && active.status !== "CLOSED" && !converting && (
                                    <Button variant="bare"
                                        onClick={() => setConverting(true)}
                                        className="flex-1 min-w-44 h-12 rounded-2xl bg-[#0066FF] hover:bg-[#0066FF]/90 text-white font-bold flex items-center justify-center gap-2 transition-all"
                                    >
                                        <FileText className="w-4 h-4" />
                                        {ar ? "تحويل إلى عرض سعر" : "Convert to Quotation"}
                                    </Button>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}
