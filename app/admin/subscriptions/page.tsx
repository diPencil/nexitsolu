"use client"

import { useState, useEffect, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import { Briefcase, Search, Plus, Loader2, X, Building2, Pencil, History, CheckCircle2, AlertCircle, RotateCcw, Layers, ListOrdered } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import { Button } from "@/components/ui/actions/button"
import { Input } from "@/components/ui/forms/input"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { getSubscriptionServiceLabel, type SubscriptionServiceCatalogRow } from "@/lib/subscriptions/subscription-services"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"

type PlanCatalogRow = {
    id: string
    serviceKey: string | null
    nameEn: string
    nameAr: string
    suggestedAmount: number | null
    sortOrder: number
    active: boolean
}

export default function AdminSubscriptions() {
    const { lang } = useLanguage()
    const [subscriptions, setSubscriptions] = useState<any[]>([])
    const [companies, setCompanies] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [expiredCount, setExpiredCount] = useState(0)
    const [activeTab, setActiveTab] = useState<'ACTIVE' | 'EXPIRED' | 'HISTORY'>('ACTIVE')
    const [renewTarget, setRenewTarget] = useState<any>(null)
    const [renewMonths, setRenewMonths] = useState("1")
    const [renewAmount, setRenewAmount] = useState("")
    const [isRenewing, setIsRenewing] = useState(false)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [serviceCatalog, setServiceCatalog] = useState<
        (SubscriptionServiceCatalogRow & {
            id: string
            sortOrder: number
            active: boolean
        })[]
    >([])
    const [planCatalog, setPlanCatalog] = useState<PlanCatalogRow[]>([])
    const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean, id: string | null }>({ isOpen: false, id: null })
    const [formData, setFormData] = useState({
        id: "", // Added id for editing
        userId: "",
        serviceKey: "",
        planPickId: "" as "" | "__custom__" | string,
        planName: "",
        amount: "",
        type: "MONTHLY",
        durationMonths: "1"
    })

    const fetchServiceCatalog = async () => {
        const result = await adminFetch<unknown[]>("/api/admin/subscription-services")
        if (!result.ok) {
            setServiceCatalog([])
            toastAdminError(result.error, lang === 'ar' ? "فشل تحميل خدمات الاشتراكات" : "Failed to load subscription services")
            return
        }
        setServiceCatalog(ensureArray(result.data))
    }

    const fetchPlanCatalog = async () => {
        const result = await adminFetch<unknown[]>("/api/admin/subscription-plans")
        if (!result.ok) {
            setPlanCatalog([])
            toastAdminError(result.error, lang === 'ar' ? "فشل تحميل خطط الاشتراكات" : "Failed to load subscription plans")
            return
        }
        setPlanCatalog(ensureArray<PlanCatalogRow>(result.data))
    }

    useEffect(() => {
        fetchSubscriptions()
        fetchCompanies()
        fetchServiceCatalog()
        fetchPlanCatalog()
    }, [])

    useEffect(() => {
        if (isModalOpen) {
            fetchServiceCatalog()
            fetchPlanCatalog()
        }
    }, [isModalOpen])

    const formServiceOptions = useMemo(() => {
        const sorted = [...serviceCatalog].sort(
            (a, b) => a.sortOrder - b.sortOrder
        )
        return sorted.filter(
            (s) => s.active || s.key === formData.serviceKey
        )
    }, [serviceCatalog, formData.serviceKey])

    const formPlanOptions = useMemo(() => {
        const sk = formData.serviceKey
        const sorted = [...planCatalog].sort(
            (a, b) => a.sortOrder - b.sortOrder
        )
        return sorted.filter((p) => {
            const scopeOk =
                p.serviceKey == null || (sk !== "" && p.serviceKey === sk)
            const activeOk =
                p.active || p.id === formData.planPickId
            return scopeOk && activeOk
        })
    }, [planCatalog, formData.serviceKey, formData.planPickId])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchSubscriptions()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, search, activeTab])

    const fetchSubscriptions = async () => {
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
                status: activeTab,
            })
            if (search.trim()) params.set("search", search.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/subscriptions?${params.toString()}`
            )
            if (!result.ok || !result.data) {
                setSubscriptions([])
                setTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل الاشتراكات" : "Failed to load subscriptions")
                return
            }
            setSubscriptions(ensureArray(result.data.items))
            setTotal(result.data.total ?? 0)
            setTotalPages(result.data.totalPages ?? 1)
            const summary = result.data.summary as
                | { allCount?: number; expiredCount?: number }
                | undefined
            setAllCount(summary?.allCount ?? result.data.total ?? 0)
            setExpiredCount(summary?.expiredCount ?? 0)
        } finally {
            setIsLoading(false)
        }
    }

    const fetchCompanies = async () => {
        try {
            const result = await adminFetch<any[]>("/api/admin/customers")
            if (!result.ok) {
                setCompanies([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل الشركات" : "Failed to load companies")
                return
            }
            setCompanies(ensureArray<any>(result.data).filter((c: any) => c.role === "COMPANY"))
        } catch (err) {
            toast.error(lang === 'ar' ? "فشل تحميل الشركات" : "Failed to load companies")
        }
    }

    const [isSaving, setIsSaving] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (isSaving) return
        setIsSaving(true)
        if (!formData.serviceKey) {
            toast.error(lang === 'ar' ? 'اختر الخدمة' : 'Please select a service')
            { setIsSaving(false); return; }
        }
        if (!formData.planPickId) {
            toast.error(
                lang === 'ar'
                    ? 'اختر الخطة من القائمة أو «اسم مخصص»'
                    : 'Pick a plan from the list or choose Custom name'
            )
            { setIsSaving(false); return; }
        }
        if (!String(formData.planName || '').trim()) {
            toast.error(
                lang === 'ar'
                    ? 'أدخل اسم الخطة أو اخترها من القائمة'
                    : 'Enter a plan name or select one from the list'
            )
            { setIsSaving(false); return; }
        }
        try {
            const isEditing = !!formData.id
            const result = await adminFetch("/api/admin/subscriptions", {
                method: isEditing ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "فشل الحفظ" : "Failed to save")
                return
            }
            {
                toast.success(lang === 'ar' ? (isEditing ? "تم التعديل!" : "تم الإضافة!") : (isEditing ? "Updated!" : "Added!"))
                setIsModalOpen(false)
                setFormData({ id: "", userId: "", serviceKey: "", planPickId: "", planName: "", amount: "", type: "MONTHLY", durationMonths: "1" })
                fetchSubscriptions()
            }
        } catch (error) {
            toast.error(lang === 'ar' ? "حدث خطأ" : "Error")
        } finally {
            setIsSaving(false)
        }
    }

    const openEditModal = (sub: any) => {
        const sk = sub.serviceKey || ""
        const match = planCatalog.find(
            (p) =>
                (p.nameEn === sub.planName || p.nameAr === sub.planName) &&
                (p.serviceKey == null || p.serviceKey === sk)
        )
        setFormData({
            id: sub.id,
            userId: sub.userId,
            serviceKey: sk,
            planPickId: match ? match.id : "__custom__",
            planName: sub.planName,
            amount: sub.amount.toString(),
            type: sub.type,
            durationMonths: "0" // Usually duration isn't clear for active subs but we need it for API consistency if it recalulates, or handle in PATCH
        })
        setIsModalOpen(true)
    }

    const openAddModal = () => {
        setFormData({ id: "", userId: "", serviceKey: "", planPickId: "", planName: "", amount: "", type: "MONTHLY", durationMonths: "1" })
        setIsModalOpen(true)
    }

    const handleTerminate = async (id: string) => {
        try {
            const result = await adminFetch(`/api/admin/subscriptions?id=${id}`, { method: "DELETE" })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "خطأ في الإيقاف" : "Error terminating")
                return
            }
            {
                toast.success(lang === 'ar' ? "تم إيقاف الخطة" : "Plan Terminated")
                fetchSubscriptions()
                setConfirmDelete({ isOpen: false, id: null })
            }
        } catch (error) {
            toast.error(lang === 'ar' ? "خطأ في الإيقاف" : "Error terminating")
        }
    }

    // Phase 2: reactivate and renew both ask for duration months.
    // Renewal extends from max(today, current endDate) on the server.
    const openRenew = (sub: any) => {
        setRenewTarget(sub)
        setRenewMonths(sub.type === "YEARLY" ? "12" : "1")
        setRenewAmount(String(sub.amount ?? ""))
    }

    const handleRenew = async () => {
        if (!renewTarget) return
        const months = Number(renewMonths)
        if (!Number.isInteger(months) || months <= 0 || months > 120) {
            toast.error(lang === 'ar' ? 'أدخل مدة صحيحة بالشهور من 1 إلى 120' : 'Enter a whole number of months between 1 and 120')
            return
        }
        const amount = Number(renewAmount)
        if (renewAmount.trim() === "" || !Number.isFinite(amount) || amount < 0) {
            toast.error(lang === 'ar' ? 'أدخل المبلغ المحصل' : 'Enter the amount collected')
            return
        }
        setIsRenewing(true)
        try {
            const result = await adminFetch<any>("/api/admin/subscriptions", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: renewTarget.id, action: "renew", durationMonths: months, amount })
            })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "خطأ في التجديد" : "Error renewing")
                return
            }
            const end = result.data?.endDate
                ? new Date(result.data.endDate).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')
                : ""
            toast.success(lang === 'ar' ? `تم التجديد حتى ${end}` : `Renewed until ${end}`)
            setRenewTarget(null)
            fetchSubscriptions()
        } finally {
            setIsRenewing(false)
        }
    }

    const effectiveStatus = (sub: any) =>
        sub.effectiveStatus ||
        (sub.status === 'ACTIVE' && new Date(sub.endDate) < new Date() ? 'EXPIRED' : sub.status)

    // Search, tab filter, and pagination happen on the server (Phase 3).
    const filtered = subscriptions

    return (
        <div className="space-y-8 pb-20">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'اشتراكات الشركات' : 'Corporate Subscriptions'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'إدارة عقود الخدمة والخطط النشطة للشركات.' : 'Manage active service contracts and plans for companies.'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <Button onClick={openAddModal} className="bg-[#0066FF] hover:bg-blue-600 rounded-2xl h-12 px-5 sm:px-6 flex items-center gap-2 group text-primary-foreground">
                        <Plus className="w-5 h-5 transition-transform group-hover:rotate-90" />
                        {lang === 'ar' ? 'اشتراك جديد' : 'New Subscription'}
                    </Button>
                    <Button
                        type="button"
                        asChild
                        variant="outline"
                        className="rounded-2xl h-12 px-4 sm:px-5 border-border bg-secondary text-foreground hover:bg-accent hover:text-foreground gap-2"
                    >
                        <Link
                            href="/admin/subscription-plans"
                            className="inline-flex items-center gap-2"
                        >
                            <ListOrdered className="w-4 h-4 text-[#0066FF] shrink-0" />
                            <span className="whitespace-nowrap">
                                {lang === "ar" ? "الخطط" : "Plans"}
                            </span>
                        </Link>
                    </Button>
                    <Button
                        type="button"
                        asChild
                        variant="outline"
                        className="rounded-2xl h-12 px-4 sm:px-5 border-border bg-secondary text-foreground hover:bg-accent hover:text-foreground gap-2"
                    >
                        <Link
                            href="/admin/subscription-services"
                            className="inline-flex items-center gap-2"
                        >
                            <Layers className="w-4 h-4 text-[#0066FF] shrink-0" />
                            <span className="whitespace-nowrap">
                                {lang === "ar" ? "الخدمات" : "Services"}
                            </span>
                        </Link>
                    </Button>
                    <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-border px-4 py-2 rounded-2xl">
                        <Briefcase className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{allCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'اشتراك' : 'subscriptions'}</span>
                    </div>
                </div>
            </div>

            <div className="relative">
                <Search className="absolute top-4 start-5 w-5 h-5 text-muted-foreground/60" />
                <Input aria-label={lang === 'ar' ? 'ابحث بالخطة أو الشركة...' : 'Search by plan or company...'} variant="bare"
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                    placeholder={lang === 'ar' ? 'ابحث بالخطة أو الشركة...' : 'Search by plan or company...'}
                    className={`w-full bg-card border border-border rounded-2xl py-4 ${lang === 'ar' ? 'pr-14 pl-6' : 'pl-14 pr-6'} text-sm focus:border-[#0066FF] outline-none transition-all shadow-inner`}
                />
            </div>

            <div className="flex bg-background p-1.5 rounded-2xl border border-border w-fit">
                <Button variant="bare"
                    onClick={() => { setActiveTab('ACTIVE'); setPage(1) }}
                    className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${activeTab === 'ACTIVE' ? 'bg-[#0066FF] text-primary-foreground shadow-none' : 'text-muted-foreground hover:text-foreground'}`}
                >
                    <CheckCircle2 className="w-4 h-4" />
                    {lang === 'ar' ? 'الاشتراكات النشطة' : 'Active Plans'}
                </Button>
                <Button variant="bare"
                    onClick={() => { setActiveTab('EXPIRED'); setPage(1) }}
                    className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${activeTab === 'EXPIRED' ? 'bg-amber-500 text-primary-foreground shadow-none' : 'text-muted-foreground hover:text-foreground'}`}
                >
                    <AlertCircle className="w-4 h-4" />
                    {lang === 'ar' ? 'منتهية الصلاحية' : 'Expired'}
                    <span className="bg-background/20 px-1.5 py-0.5 rounded-md text-[10px]">
                        {expiredCount}
                    </span>
                </Button>
                <Button variant="bare"
                    onClick={() => { setActiveTab('HISTORY'); setPage(1) }}
                    className={`px-6 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${activeTab === 'HISTORY' ? 'bg-red-500 text-primary-foreground shadow-none' : 'text-muted-foreground hover:text-foreground'}`}
                >
                    <History className="w-4 h-4" />
                    {lang === 'ar' ? 'سجل الاشتراكات' : 'History'}
                </Button>
            </div>

            {isLoading ? (
                <div className="py-20 text-center"><Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto" /></div>
            ) : filtered.length === 0 ? (
                <div className="py-20 text-center bg-background rounded-4xl border border-border text-muted-foreground/60">
                    {lang === 'ar' ? (activeTab === 'ACTIVE' ? 'لا توجد اشتراكات نشطة' : activeTab === 'EXPIRED' ? 'لا توجد اشتراكات منتهية الصلاحية' : 'السجل فارغ') : (activeTab === 'ACTIVE' ? 'No active plans found' : activeTab === 'EXPIRED' ? 'No expired plans' : 'History is empty')}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filtered.map((sub, i) => (
                        <motion.div
                            key={sub.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: i * 0.05 }}
                            className="p-6 rounded-4xl bg-popover border border-border hover:border-[#0066FF]/50 transition-all relative group overflow-hidden shadow-none"
                        >
                            {/* Blue Glow Influence - Intensified Dashboard Style */}
                            <div className="absolute -right-20 -top-20 w-64 h-64 bg-[#0066FF]/20 blur-[100px] rounded-full pointer-events-none group-hover:bg-[#0066FF]/40 transition-all" />
                            <div className="absolute -left-20 -bottom-20 w-48 h-48 bg-purple-500/10 blur-[80px] rounded-full pointer-events-none group-hover:bg-purple-500/20 transition-all" />
                            
                            {/* Double Border Effect */}
                            <div className="absolute inset-px border border-border rounded-[2.2rem] pointer-events-none z-20" />

                            <div className="relative z-30">
                            <div className="flex justify-between items-start mb-6">
                                <div className="p-3 rounded-2xl bg-[#0066FF]/10 text-[#0066FF]">
                                    <Briefcase className="w-6 h-6" />
                                </div>
                                <div className="text-end">
                                    <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full ${effectiveStatus(sub) === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-500' : effectiveStatus(sub) === 'EXPIRED' ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500'}`}>
                                        {effectiveStatus(sub) === 'ACTIVE' ? (lang === 'ar' ? 'نشط' : 'ACTIVE') : effectiveStatus(sub) === 'EXPIRED' ? (lang === 'ar' ? 'منتهي الصلاحية' : 'EXPIRED') : (lang === 'ar' ? 'منتهي' : 'ENDED')}
                                    </span>
                                    <p className="text-xl font-black mt-2">{sub.amount} {lang === 'ar' ? 'ج.م' : 'EGP'}</p>
                                </div>
                            </div>
                            
                            <h3 className="text-lg font-bold mb-1">{sub.planName}</h3>
                            {sub.serviceKey && (
                                <p className="text-xs font-bold text-[#0066FF]/90 mb-2 uppercase tracking-wide">
                                    {getSubscriptionServiceLabel(sub.serviceKey, lang, serviceCatalog)}
                                </p>
                            )}
                            <div className="flex items-center gap-2 text-muted-foreground mb-6">
                                <Building2 className="w-4 h-4" />
                                <span className="text-sm font-medium">{sub.user?.name}</span>
                            </div>

                            <div className="space-y-3 py-4 border-y border-border/60 mb-6">
                                <div className="flex justify-between text-xs">
                                    <span className="text-muted-foreground">{lang === 'ar' ? 'البداية' : 'Start'}</span>
                                    <span className="text-zinc-300">{new Date(sub.startDate).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}</span>
                                </div>
                                <div className="flex justify-between text-xs">
                                    <span className="text-muted-foreground">{lang === 'ar' ? 'الانتهاء' : 'Expiry'}</span>
                                    <span className={`font-bold ${effectiveStatus(sub) === 'ACTIVE' ? 'text-[#0066FF]' : 'text-red-500'}`}>{new Date(sub.endDate).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}</span>
                                </div>
                            </div>

                              <div className="flex gap-2">
                                {effectiveStatus(sub) === 'ACTIVE' ? (
                                    <>
                                        <Button variant="bare"
                                            onClick={() => openEditModal(sub)}
                                            aria-label={lang === 'ar' ? 'تعديل' : 'Edit'}
                                            className="p-3 bg-secondary border border-border rounded-2xl text-muted-foreground hover:text-[#0066FF] hover:bg-blue-500/10 transition-all"
                                        >
                                            <Pencil className="w-4 h-4" />
                                        </Button>
                                        <Button variant="bare"
                                            onClick={() => openRenew(sub)}
                                            className="px-3 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-500 hover:bg-emerald-500 hover:text-foreground transition-all flex items-center justify-center gap-1.5 font-black uppercase tracking-widest"
                                        >
                                            <RotateCcw className="w-4 h-4" />
                                            {lang === 'ar' ? 'تجديد' : 'Renew'}
                                        </Button>
                                        <Button variant="bare"
                                            onClick={() => setConfirmDelete({ isOpen: true, id: sub.id })}
                                            className="flex-1 py-3 rounded-2xl bg-secondary border border-border text-[10px] text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-all flex items-center justify-center gap-2 font-black uppercase tracking-widest"
                                        >
                                            <AlertCircle className="w-4 h-4" />
                                            {lang === 'ar' ? 'إيقاف الخطة' : 'Stop Plan'}
                                        </Button>
                                    </>
                                ) : (
                                    <Button variant="bare"
                                        onClick={() => openRenew(sub)}
                                        className="w-full py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-500 hover:bg-emerald-500 hover:text-foreground transition-all flex items-center justify-center gap-2 font-black uppercase tracking-widest"
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                        {effectiveStatus(sub) === 'EXPIRED'
                                            ? (lang === 'ar' ? 'تجديد الاشتراك' : 'Renew Plan')
                                            : (lang === 'ar' ? 'إعادة تفعيل' : 'Reactivate Plan')}
                                    </Button>
                                )}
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
                {isModalOpen && (
                    <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xl bg-black/80 overflow-y-auto">
                        <motion.div
                            initial={{ scale: 0.98, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.98, opacity: 0 }}
                            className="w-full max-w-[420px] max-h-[92vh] my-auto flex flex-col bg-card border-border rounded-3xl overflow-hidden shadow-none"
                        >
                            <div className="px-4 py-3 border-b border-border flex items-start justify-between gap-3 shrink-0">
                                <div className="min-w-0">
                                    <h2 className="text-lg font-bold leading-tight">{formData.id ? (lang === 'ar' ? 'تعديل اشتراك' : 'Edit Subscription') : (lang === 'ar' ? 'اشتراك جديد' : 'New Subscription')}</h2>
                                    <p className="text-[10px] text-muted-foreground mt-0.5 uppercase tracking-widest">{formData.id ? (lang === 'ar' ? 'تحديث بيانات الخطة' : 'Update plan') : (lang === 'ar' ? 'تعيين خطة لشركة' : 'Assign plan to a company')}</p>
                                </div>
                                <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" type="button" onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent/50 rounded-lg shrink-0"><X className="w-5 h-5" /></Button>
                            </div>

                            <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
                            <div className="overflow-y-auto overscroll-contain px-4 py-3 space-y-3.5 max-h-[min(70vh,560px)]">
                                 <div className="space-y-1">
                                    <Label variant="bare" htmlFor="subscriptions-field-1" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'اختر الشركة' : 'Select Company'}</Label>
                                    <NativeSelect id="subscriptions-field-1" 
                                        required
                                        className={`w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF] ${lang === 'ar' ? 'text-right' : ''}`}
                                        value={formData.userId}
                                        onChange={(e) => setFormData({ ...formData, userId: e.target.value })}
                                    >
                                        <option value="">{lang === 'ar' ? 'اختر شركة...' : 'Choose a company...'}</option>
                                        {companies.map(c => (
                                            <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
                                        ))}
                                    </NativeSelect>
                                </div>

                                <div className="space-y-1">
                                    <Label variant="bare" htmlFor="subscriptions-field-2" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'الخدمة' : 'Service'}</Label>
                                    <NativeSelect id="subscriptions-field-2"
                                        required
                                        className={`w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF] ${lang === 'ar' ? 'text-right' : ''}`}
                                        value={formData.serviceKey}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                serviceKey: e.target.value,
                                                planPickId: "",
                                                planName: "",
                                            })
                                        }
                                    >
                                        <option value="">
                                            {lang === 'ar' ? 'اختر الخدمة…' : 'Select a service…'}
                                        </option>
                                        {formData.serviceKey &&
                                            !formServiceOptions.some(
                                                (s) =>
                                                    s.key === formData.serviceKey
                                            ) && (
                                                <option
                                                    value={formData.serviceKey}
                                                >
                                                    {formData.serviceKey}
                                                    {lang === "ar"
                                                        ? " (غير مدرج)"
                                                        : " (not in list)"}
                                                </option>
                                            )}
                                        {formServiceOptions.map((opt) => (
                                            <option key={opt.key} value={opt.key}>
                                                {lang === 'ar' ? opt.nameAr : opt.nameEn}
                                                {!opt.active
                                                    ? lang === 'ar'
                                                        ? ' (موقوفة)'
                                                        : ' (inactive)'
                                                    : ''}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                    <p className="text-[9px] text-muted-foreground/60 leading-snug">
                                        {lang === 'ar'
                                            ? 'أضف الخدمات من زر «الخدمات» بجانب اشتراك جديد.'
                                            : 'Add service types from the Services button next to New Subscription.'}
                                    </p>
                                </div>

                                 <div className="space-y-1">
                                    <Label variant="bare" htmlFor="subscriptions-field-3" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'الخطة' : 'Plan'}</Label>
                                    <NativeSelect id="subscriptions-field-3"
                                        disabled={!formData.serviceKey}
                                        className={`w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF] disabled:opacity-40 ${lang === 'ar' ? 'text-right' : ''}`}
                                        value={formData.planPickId}
                                        onChange={(e) => {
                                            const v = e.target.value
                                            if (v === "__custom__") {
                                                setFormData((fd) => ({
                                                    ...fd,
                                                    planPickId: "__custom__",
                                                    planName: "",
                                                }))
                                                return
                                            }
                                            if (!v) {
                                                setFormData((fd) => ({
                                                    ...fd,
                                                    planPickId: "",
                                                    planName: "",
                                                }))
                                                return
                                            }
                                            const row = planCatalog.find((p) => p.id === v)
                                            if (!row) return
                                            setFormData((fd) => ({
                                                ...fd,
                                                planPickId: v,
                                                planName:
                                                    lang === "ar"
                                                        ? row.nameAr
                                                        : row.nameEn,
                                                amount:
                                                    row.suggestedAmount != null
                                                        ? String(row.suggestedAmount)
                                                        : fd.amount,
                                            }))
                                        }}
                                    >
                                        <option value="">
                                            {lang === 'ar' ? 'اختر الخطة…' : 'Select a plan…'}
                                        </option>
                                        {formPlanOptions.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {lang === 'ar' ? p.nameAr : p.nameEn}
                                                {!p.active
                                                    ? lang === 'ar'
                                                        ? ' (موقوفة)'
                                                        : ' (inactive)'
                                                    : ''}
                                            </option>
                                        ))}
                                        <option value="__custom__">
                                            {lang === 'ar'
                                                ? 'اسم مخصص'
                                                : 'Custom name'}
                                        </option>
                                    </NativeSelect>
                                    <Input aria-label={
                                            lang === 'ar'
                                                ? "يُملأ تلقائياً عند اختيار خطة، أو اكتب يدوياً مع «اسم مخصص»"
                                                : "Filled when you pick a plan, or type with “Custom name”"
                                        } variant="bare"
                                        required
                                        readOnly={
                                            !!formData.planPickId &&
                                            formData.planPickId !== "__custom__"
                                        }
                                        className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF] read-only:opacity-80"
                                        placeholder={
                                            lang === 'ar'
                                                ? "يُملأ تلقائياً عند اختيار خطة، أو اكتب يدوياً مع «اسم مخصص»"
                                                : "Filled when you pick a plan, or type with “Custom name”"
                                        }
                                        value={formData.planName}
                                        onChange={(e) =>
                                            setFormData((fd) => ({
                                                ...fd,
                                                planName: e.target.value,
                                            }))
                                        }
                                    />
                                    <p className="text-[9px] text-muted-foreground/60 leading-snug">
                                        {lang === 'ar'
                                            ? 'عرّف الخطط من زر «الخطط». الخطة المخصصة للخدمة تظهر بعد اختيار الخدمة؛ كل الخدمات = تظهر دائماً.'
                                            : 'Define plans under Plans. Service-specific tiers show after you pick a service; “all services” plans always appear.'}
                                    </p>
                                </div>
                               <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                         <Label variant="bare" htmlFor="subscriptions-field-4" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'المبلغ (ج.م)' : 'Amount (EGP)'}</Label>
                                        <Input variant="bare" id="subscriptions-field-4" 
                                            required
                                            type="number"
                                            className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                            value={formData.amount}
                                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label variant="bare" htmlFor="subscriptions-field-5" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'دورة الفوترة' : 'Billing'}</Label>
                                        <NativeSelect id="subscriptions-field-5" 
                                            className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                            value={formData.type}
                                            onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                        >
                                            <option value="MONTHLY">{lang === 'ar' ? 'شهري' : 'Monthly'}</option>
                                            <option value="YEARLY">{lang === 'ar' ? 'سنوي' : 'Yearly'}</option>
                                        </NativeSelect>
                                    </div>
                                </div>

                                 <div className="space-y-1">
                                    <Label variant="bare" htmlFor="subscriptions-field-6" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'المدة (شهور)' : 'Duration (mo.)'}</Label>
                                    <Input variant="bare" id="subscriptions-field-6" 
                                        type="number"
                                        className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                        value={formData.durationMonths}
                                        onChange={(e) => setFormData({ ...formData, durationMonths: e.target.value })}
                                    />
                                </div>
                            </div>

                                 <div className="flex gap-3 px-4 py-3 border-t border-border shrink-0 bg-background/95">
                                    <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)} className="flex-1 h-10 text-sm rounded-xl bg-secondary text-muted-foreground hover:text-foreground border border-border">
                                        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                    </Button>
                                    <Button type="submit" disabled={isSaving} className="flex-1 h-10 text-sm rounded-xl bg-[#0066FF] hover:bg-blue-600 text-foreground font-bold">
                                        {formData.id ? (lang === 'ar' ? 'تحديث' : 'Update') : (lang === 'ar' ? 'تفعيل' : 'Activate')}
                                    </Button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {renewTarget && (
                    <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-4 backdrop-blur-xl bg-black/80">
                        <motion.div
                            initial={{ scale: 0.98, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.98, opacity: 0 }}
                            className="w-full max-w-[420px] bg-card border border-border rounded-3xl overflow-hidden"
                        >
                            <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-lg font-bold">
                                        {effectiveStatus(renewTarget) === 'ACTIVE'
                                            ? (lang === 'ar' ? 'تجديد الاشتراك' : 'Renew Subscription')
                                            : (lang === 'ar' ? 'إعادة تفعيل الاشتراك' : 'Reactivate Subscription')}
                                    </h2>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {renewTarget.planName} - {renewTarget.user?.name || ''}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {lang === 'ar'
                                            ? `تاريخ الانتهاء الحالي: ${new Date(renewTarget.endDate).toLocaleDateString('ar-EG')}. التجديد يمتد من التاريخ الأبعد بين اليوم وتاريخ الانتهاء.`
                                            : `Current expiry: ${new Date(renewTarget.endDate).toLocaleDateString('en-US')}. Renewal extends from the later of today and the current expiry.`}
                                    </p>
                                </div>
                                <Button variant="bare" type="button" onClick={() => setRenewTarget(null)} aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} className="p-2 hover:bg-accent/50 rounded-lg shrink-0">
                                    <X className="w-5 h-5" />
                                </Button>
                            </div>
                            <div className="px-5 py-4 space-y-2">
                                <Label variant="bare" htmlFor="renew-months" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                    {lang === 'ar' ? 'مدة التجديد (شهور)' : 'Renewal duration (months)'}
                                </Label>
                                <Input
                                    id="renew-months"
                                    type="number"
                                    min="1"
                                    max="120"
                                    step="1"
                                    value={renewMonths}
                                    onChange={(e) => setRenewMonths(e.target.value)}
                                    className="bg-secondary border-border rounded-xl h-auto py-2.5 px-3 text-sm"
                                />
                                <Label variant="bare" htmlFor="renew-amount" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest pt-2 block">
                                    {lang === 'ar' ? 'المبلغ المحصل (ج.م)' : 'Amount collected (EGP)'}
                                </Label>
                                <Input
                                    id="renew-amount"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={renewAmount}
                                    onChange={(e) => setRenewAmount(e.target.value)}
                                    className="bg-secondary border-border rounded-xl h-auto py-2.5 px-3 text-sm"
                                />
                                <p className="text-xs text-muted-foreground">
                                    {lang === 'ar'
                                        ? 'يُسجل هذا المبلغ كدفعة في إيرادات الاشتراكات المحصلة.'
                                        : 'This amount is recorded as a payment in collected subscription revenue.'}
                                </p>
                            </div>
                            <div className="flex gap-3 px-5 py-4 border-t border-border">
                                <Button variant="secondary" type="button" onClick={() => setRenewTarget(null)} className="flex-1 h-10 text-sm rounded-xl bg-secondary text-muted-foreground hover:text-foreground border border-border">
                                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                </Button>
                                <Button type="button" disabled={isRenewing} onClick={handleRenew} className="flex-1 h-10 text-sm rounded-xl bg-[#0066FF] hover:bg-blue-600 text-foreground font-bold">
                                    {isRenewing ? <Loader2 className="w-4 h-4 animate-spin" /> : (lang === 'ar' ? 'تأكيد التجديد' : 'Confirm Renewal')}
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <ConfirmDialog 
                isOpen={confirmDelete.isOpen}
                onConfirm={() => confirmDelete.id && handleTerminate(confirmDelete.id)}
                onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
                title={lang === 'ar' ? 'إيقاف الاشتراك؟' : 'Stop Subscription?'}
                message={lang === 'ar' ? 'هل أنت متأكد من رغبتك في إيقاف هذا الاشتراك مؤقتاً؟ لن يتم حذفه من السجلات.' : 'Are you sure you want to stop this plan? It will be moved to history but not deleted.'}
                confirmText={lang === 'ar' ? 'تأكيد الإيقاف' : 'Stop Plan'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
            />
        </div>
    )
}
