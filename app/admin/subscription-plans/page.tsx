"use client"

import { useState, useEffect, useRef } from "react"
import { motion } from "framer-motion"
import { ListOrdered, Plus, Loader2, Pencil, Trash2, X, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/actions/button"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { currencyLabel } from "@/lib/shared/admin-labels"

type ServiceRow = {
    id: string
    key: string
    nameEn: string
    nameAr: string
    active: boolean
}

type PlanRow = {
    id: string
    serviceKey: string | null
    nameEn: string
    nameAr: string
    suggestedAmount: number | null
    sortOrder: number
    active: boolean
}

export default function AdminSubscriptionPlansPage() {
    const { lang } = useLanguage()
    const [rows, setRows] = useState<PlanRow[]>([])
    const [services, setServices] = useState<ServiceRow[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
    const [deleteLabels, setDeleteLabels] = useState<{
        ar: string
        en: string
    } | null>(null)
    const pendingDeletePlan = useRef<PlanRow | null>(null)

    const [form, setForm] = useState({
        serviceKey: "",
        nameEn: "",
        nameAr: "",
        suggestedAmount: "",
        sortOrder: "0",
        active: true,
    })

    const load = async () => {
        setIsLoading(true)
        try {
            const [plansResult, svcResult] = await Promise.all([
                adminFetch<PaginatedList<PlanRow>>(`/api/admin/subscription-plans?page=${page}&pageSize=20${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""}`),
                adminFetch<unknown[]>("/api/admin/subscription-services"),
            ])
            if (plansResult.ok && plansResult.data) {
                setRows(ensureArray<PlanRow>(plansResult.data.items))
                setTotal(plansResult.data.total ?? 0)
                setTotalPages(plansResult.data.totalPages ?? 1)
                const summary = plansResult.data.summary as { allCount?: number } | undefined
                setAllCount(summary?.allCount ?? plansResult.data.total ?? 0)
            } else {
                setRows([])
                toastAdminError(plansResult.error, lang === "ar" ? "فشل تحميل الخطط" : "Failed to load plans")
            }
            if (svcResult.ok) {
                setServices(ensureArray<ServiceRow>(svcResult.data))
            } else {
                setServices([])
                toastAdminError(svcResult.error, lang === "ar" ? "فشل تحميل الخدمات" : "Failed to load services")
            }
        } catch {
            toast.error(lang === "ar" ? "فشل التحميل" : "Failed to load")
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            load()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, search])

    const serviceLabel = (key: string | null) => {
        if (!key)
            return lang === "ar" ? "كل الخدمات" : "All services"
        const s = services.find((x) => x.key === key)
        if (!s) return key
        return lang === "ar" ? s.nameAr : s.nameEn
    }

    const openCreate = () => {
        setEditingId(null)
        setForm({
            serviceKey: "",
            nameEn: "",
            nameAr: "",
            suggestedAmount: "",
            sortOrder: String(allCount),
            active: true,
        })
        setIsModalOpen(true)
    }

    const openEdit = (r: PlanRow) => {
        setEditingId(r.id)
        setForm({
            serviceKey: r.serviceKey || "",
            nameEn: r.nameEn,
            nameAr: r.nameAr,
            suggestedAmount:
                r.suggestedAmount != null ? String(r.suggestedAmount) : "",
            sortOrder: String(r.sortOrder),
            active: r.active,
        })
        setIsModalOpen(true)
    }

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        const nameEn = form.nameEn.trim()
        const nameAr = form.nameAr.trim()
        if (!nameEn || !nameAr) {
            toast.error(
                lang === "ar"
                    ? "أدخل الاسم بالعربي والإنجليزي"
                    : "Enter Arabic and English names"
            )
            return
        }
        const sortOrder = parseInt(form.sortOrder, 10)
        setIsSaving(true)
        try {
            if (editingId) {
                const result = await adminFetch(
                    `/api/admin/subscription-plans/${editingId}`,
                    {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            nameEn,
                            nameAr,
                            serviceKey: form.serviceKey || null,
                            suggestedAmount: form.suggestedAmount.trim() || null,
                            sortOrder: Number.isNaN(sortOrder) ? 0 : sortOrder,
                            active: form.active,
                        }),
                    }
                )
                if (!result.ok) {
                    toastAdminError(result.error, lang === "ar" ? "فشل التحديث" : "Failed to update")
                    return
                }
                toast.success(lang === "ar" ? "تم التحديث" : "Updated")
            } else {
                const result = await adminFetch("/api/admin/subscription-plans", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        nameEn,
                        nameAr,
                        serviceKey: form.serviceKey || null,
                        suggestedAmount: form.suggestedAmount.trim() || null,
                        sortOrder: Number.isNaN(sortOrder) ? 0 : sortOrder,
                        active: form.active,
                    }),
                })
                if (!result.ok) {
                    toastAdminError(result.error, lang === "ar" ? "فشلت الإضافة" : "Failed to add")
                    return
                }
                toast.success(lang === "ar" ? "تمت الإضافة" : "Added")
            }
            setIsModalOpen(false)
            load()
        } catch {
            toast.error(lang === "ar" ? "حدث خطأ" : "Error")
        } finally {
            setIsSaving(false)
        }
    }

    const openDeleteDialog = (r: PlanRow) => {
        pendingDeletePlan.current = r
        setDeleteLabels({ ar: r.nameAr, en: r.nameEn })
        setDeleteDialogOpen(true)
    }

    const closeDeleteDialog = () => {
        setDeleteDialogOpen(false)
        setDeleteLabels(null)
        pendingDeletePlan.current = null
    }

    const executeConfirmedDelete = async () => {
        const r = pendingDeletePlan.current
        if (!r) return
        try {
            const result = await adminFetch(`/api/admin/subscription-plans/${r.id}`, {
                method: "DELETE",
            })
            if (result.ok) {
                pendingDeletePlan.current = null
                setDeleteDialogOpen(false)
                setDeleteLabels(null)
                toast.success(lang === "ar" ? "تم الحذف" : "Deleted")
                load()
                return
            }
            if (result.error === "PLAN_IN_USE") {
                toast.error(
                    lang === "ar"
                        ? "لا يمكن الحذف: توجد اشتراكات بنفس اسم الخطة."
                        : "Cannot delete: subscriptions still use this plan name."
                )
                return
            }
            toastAdminError(result.error, lang === "ar" ? "فشل الحذف" : "Failed to delete")
        } catch {
            toast.error(lang === "ar" ? "فشل الحذف" : "Failed to delete")
        }
    }

    return (
        <div className="space-y-8 w-full pb-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <Link
                        href="/admin/subscriptions"
                        className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-[#0066FF] mb-3"
                    >
                        <ArrowLeft
                            className={`w-4 h-4 ${lang === "ar" ? "rotate-180" : ""}`}
                        />
                        {lang === "ar" ? "الاشتراكات" : "Subscriptions"}
                    </Link>
                    <h1 className="text-3xl font-bold flex items-center gap-3">
                        <ListOrdered className="w-8 h-8 text-[#0066FF]" />
                        {lang === "ar" ? "خطط الاشتراك" : "Subscription plans"}
                    </h1>
                    <p className="text-muted-foreground mt-2 text-sm">
                        {lang === "ar"
                            ? "عرّف الباقات (برونز، ذهب، بريميوم…). يمكن ربط الخطة بخدمة محددة أو جعلها متاحة لكل الخدمات."
                            : "Define tiers (Bronze, Gold, Premium…). Tie a plan to one service or leave “all services”."}
                    </p>
                </div>
                <Button
                    type="button"
                    onClick={openCreate}
                    className="rounded-2xl h-12 bg-[#0066FF] hover:bg-blue-600 text-white gap-2 [&_svg]:text-white"
                >
                    <Plus className="w-5 h-5" />
                    {lang === "ar" ? "خطة جديدة" : "New plan"}
                </Button>
            </div>

            <Input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                placeholder={lang === "ar" ? "ابحث في الخطط..." : "Search plans..."}
                className="w-full sm:w-80 rounded-2xl"
                aria-label={lang === "ar" ? "بحث" : "Search"}
            />

            {isLoading ? (
                <div className="py-20 flex justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-[#0066FF]" />
                </div>
            ) : rows.length === 0 ? (
                <div className="py-16 text-center text-muted-foreground border border-border rounded-3xl">
                    {lang === "ar" ? "لا توجد خطط بعد" : "No plans yet"}
                </div>
            ) : (
                <div className="space-y-2">
                    {rows.map((r, i) => (
                        <motion.div
                            key={r.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.03 }}
                            className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-card border border-border"
                        >
                            <div className="flex-1 min-w-0">
                                <p className="font-bold text-foreground">
                                    {lang === "ar" ? r.nameAr : r.nameEn}
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    {serviceLabel(r.serviceKey)}
                                    {r.suggestedAmount != null
                                        ? ` · ${r.suggestedAmount} ${currencyLabel(lang)}`
                                        : ""}
                                </p>
                                {!r.active && (
                                    <span className="text-[10px] text-amber-500 font-black uppercase mt-1 inline-block">
                                        {lang === "ar" ? "موقوفة" : "Inactive"}
                                    </span>
                                )}
                            </div>
                            <div className="text-xs text-muted-foreground">
                                #{r.sortOrder}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <Button aria-label={lang === "ar" ? "تعديل" : "Edit"}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openEdit(r)}
                                    className="border-border rounded-xl"
                                    title={lang === "ar" ? "تعديل" : "Edit"}
                                >
                                    <Pencil className="w-4 h-4" />
                                </Button>
                                <Button aria-label={lang === "ar" ? "حذف" : "Delete"}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openDeleteDialog(r)}
                                    className="border-border rounded-xl text-muted-foreground hover:text-red-400 hover:border-red-500/30 hover:bg-red-500/10"
                                    title={lang === "ar" ? "حذف" : "Delete"}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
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
            {isModalOpen && (
                <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-101 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
                    <motion.div
                        initial={{ scale: 0.98, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="w-full max-w-md bg-card border border-border rounded-2xl shadow-none overflow-hidden max-h-[92vh] overflow-y-auto"
                    >
                        <div className="px-4 py-3 border-b border-border flex items-center justify-between sticky top-0 bg-card">
                            <h2 className="font-bold">
                                {editingId
                                    ? lang === "ar"
                                        ? "تعديل خطة"
                                        : "Edit plan"
                                    : lang === "ar"
                                      ? "خطة جديدة"
                                      : "New plan"}
                            </h2>
                            <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare"
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 rounded-lg hover:bg-accent/50"
                            >
                                <X className="w-4 h-4" />
                            </Button>
                        </div>
                        <form onSubmit={submit} className="p-4 space-y-3">
                            <div className="space-y-1">
                                <Label variant="bare" htmlFor="subscription-plans-field-1" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                    {lang === "ar" ? "الخدمة (اختياري)" : "Service (optional)"}
                                </Label>
                                <NativeSelect id="subscription-plans-field-1"
                                    className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                    value={form.serviceKey}
                                    onChange={(e) =>
                                        setForm((f) => ({
                                            ...f,
                                            serviceKey: e.target.value,
                                        }))
                                    }
                                >
                                    <option value="">
                                        {lang === "ar"
                                            ? "كل الخدمات"
                                            : "All services"}
                                    </option>
                                    {services
                                        .filter((s) => s.active)
                                        .map((s) => (
                                            <option key={s.id} value={s.key}>
                                                {lang === "ar"
                                                    ? s.nameAr
                                                    : s.nameEn}
                                            </option>
                                        ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1">
                                <Label variant="bare" htmlFor="subscription-plans-field-2" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                    EN
                                </Label>
                                <Input variant="bare" id="subscription-plans-field-2"
                                    required
                                    className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                    value={form.nameEn}
                                    onChange={(e) =>
                                        setForm((f) => ({
                                            ...f,
                                            nameEn: e.target.value,
                                        }))
                                    }
                                />
                            </div>
                            <div className="space-y-1">
                                <Label variant="bare" htmlFor="subscription-plans-field-3" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                    عربي
                                </Label>
                                <Input variant="bare" id="subscription-plans-field-3"
                                    required
                                    className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                    dir="rtl"
                                    value={form.nameAr}
                                    onChange={(e) =>
                                        setForm((f) => ({
                                            ...f,
                                            nameAr: e.target.value,
                                        }))
                                    }
                                />
                            </div>
                            <div className="space-y-1">
                                <Label variant="bare" htmlFor="subscription-plans-field-4" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                    {lang === "ar"
                                        ? "مبلغ مقترح (ج.م، اختياري)"
                                        : "Suggested amount (EGP, optional)"}
                                </Label>
                                <Input variant="bare" id="subscription-plans-field-4"
                                    type="number"
                                    className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                    value={form.suggestedAmount}
                                    onChange={(e) =>
                                        setForm((f) => ({
                                            ...f,
                                            suggestedAmount: e.target.value,
                                        }))
                                    }
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label variant="bare" htmlFor="subscription-plans-field-5" className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                                        {lang === "ar" ? "ترتيب" : "Sort"}
                                    </Label>
                                    <Input variant="bare" id="subscription-plans-field-5"
                                        type="number"
                                        className="w-full bg-secondary border border-border rounded-xl py-2.5 px-3 text-sm text-foreground outline-none focus:border-[#0066FF]"
                                        value={form.sortOrder}
                                        onChange={(e) =>
                                            setForm((f) => ({
                                                ...f,
                                                sortOrder: e.target.value,
                                            }))
                                        }
                                    />
                                </div>
                                <div className="space-y-1 flex flex-col justify-end">
                                    <Label variant="bare" htmlFor="subscription-plans-field-6" className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                                        <Input variant="bare" id="subscription-plans-field-6"
                                            type="checkbox"
                                            checked={form.active}
                                            onChange={(e) =>
                                                setForm((f) => ({
                                                    ...f,
                                                    active: e.target.checked,
                                                }))
                                            }
                                            className="rounded border-border"
                                        />
                                        {lang === "ar" ? "نشطة" : "Active"}
                                    </Label>
                                </div>
                            </div>
                            <div className="flex gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="flex-1 rounded-xl border-border"
                                    onClick={() => setIsModalOpen(false)}
                                >
                                    {lang === "ar" ? "إلغاء" : "Cancel"}
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={isSaving}
                                    className="flex-1 rounded-xl bg-[#0066FF] hover:bg-blue-600 text-white [&_svg]:text-white"
                                >
                                    {isSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : editingId ? (
                                        lang === "ar" ? "حفظ" : "Save"
                                    ) : (
                                        lang === "ar" ? "إضافة" : "Add"
                                    )}
                                </Button>
                            </div>
                        </form>
                    </motion.div>
                </div>
            )}

            <ConfirmDialog
                isOpen={deleteDialogOpen}
                onCancel={closeDeleteDialog}
                onConfirm={() => void executeConfirmedDelete()}
                title={lang === "ar" ? "حذف الخطة؟" : "Delete plan?"}
                message={
                    deleteLabels
                        ? lang === "ar"
                          ? `سيتم حذف «${deleteLabels.ar}» نهائياً. لا يمكن التراجع.`
                          : `"${deleteLabels.en}" will be permanently removed. This cannot be undone.`
                        : ""
                }
                confirmText={lang === "ar" ? "حذف" : "Delete"}
                cancelText={lang === "ar" ? "إلغاء" : "Cancel"}
                danger
            />
        </div>
    )
}
