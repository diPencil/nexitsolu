"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Wallet, Plus, Loader2, Trash2, Pencil, X, Calendar, Tag } from "lucide-react"
import { Button } from "@/components/ui/actions/button"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { Textarea } from "@/components/ui/forms/textarea"
import { currencyLabel } from "@/lib/shared/admin-labels"

const CATEGORIES = [
    { value: "", en: "None", ar: "بدون" },
    { value: "WAREHOUSE", en: "Warehouse / storage", ar: "مستودع / تخزين" },
    { value: "TRANSPORT", en: "Transport / delivery", ar: "نقل / توصيل" },
    { value: "SHARED", en: "Shared / partners", ar: "مشترك / شركاء" },
    { value: "OTHER", en: "Other", ar: "أخرى" },
]

type ExpenseRow = {
    id: string
    title: string
    amount: number
    spentAt: string
    category: string | null
    notes: string | null
    createdBy: { name: string | null; email: string | null } | null
}

export default function InternalExpensesPage() {
    const { lang } = useLanguage()
    const [rows, setRows] = useState<ExpenseRow[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [totalAmount, setTotalAmount] = useState(0)

    const [form, setForm] = useState({
        title: "",
        amount: "",
        spentAt: new Date().toISOString().slice(0, 10),
        category: "",
        notes: "",
    })

    const load = async () => {
        setIsLoading(true)
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (search.trim()) params.set("search", search.trim())
            const result = await adminFetch<PaginatedList<ExpenseRow>>(
                `/api/admin/internal-expenses?${params.toString()}`
            )
            if (result.ok && result.data) {
                setRows(ensureArray<ExpenseRow>(result.data.items))
                setTotal(result.data.total ?? 0)
                setTotalPages(result.data.totalPages ?? 1)
                const summary = result.data.summary as
                    | { totalAmount?: number; allCount?: number }
                    | undefined
                setTotalAmount(summary?.totalAmount ?? 0)
                setAllCount(summary?.allCount ?? result.data.total ?? 0)
            } else {
                setRows([])
                setTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === "ar" ? "فشل التحميل" : "Failed to load")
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

    // Whole-ledger total comes from the server summary (Phase 3),
    // so it stays correct while only one page is loaded.
    const totalRecorded = totalAmount

    const openCreate = () => {
        setEditingId(null)
        setForm({
            title: "",
            amount: "",
            spentAt: new Date().toISOString().slice(0, 10),
            category: "",
            notes: "",
        })
        setIsModalOpen(true)
    }

    const openEdit = (r: ExpenseRow) => {
        setEditingId(r.id)
        setForm({
            title: r.title,
            amount: String(r.amount),
            spentAt: new Date(r.spentAt).toISOString().slice(0, 10),
            category: r.category || "",
            notes: r.notes || "",
        })
        setIsModalOpen(true)
    }

    const submit = async (e: React.FormEvent) => {
        e.preventDefault()
        const title = form.title.trim()
        const amount = parseFloat(form.amount)
        if (!title || !Number.isFinite(amount) || amount <= 0) {
            toast.error(
                lang === "ar"
                    ? "أدخل عنوانًا ومبلغًا صحيحًا"
                    : "Enter title and valid amount"
            )
            return
        }
        setIsSaving(true)
        try {
            const payload = {
                title,
                amount,
                spentAt: form.spentAt
                    ? new Date(form.spentAt + "T12:00:00").toISOString()
                    : undefined,
                category: form.category || null,
                notes: form.notes.trim() || null,
            }
            const result = editingId
                ? await adminFetch("/api/admin/internal-expenses", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ id: editingId, ...payload }),
                  })
                : await adminFetch("/api/admin/internal-expenses", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(payload),
                  })
            if (!result.ok) {
                toastAdminError(result.error, lang === "ar" ? "فشل الحفظ" : "Failed to save")
                return
            }
            toast.success(
                lang === "ar"
                    ? editingId
                        ? "تم التحديث"
                        : "تم الحفظ"
                    : editingId
                      ? "Updated"
                      : "Saved"
            )
            setIsModalOpen(false)
            load()
        } catch {
            toast.error(lang === "ar" ? "حدث خطأ" : "Error")
        } finally {
            setIsSaving(false)
        }
    }

    const remove = async (id: string) => {
        try {
            const result = await adminFetch(
                `/api/admin/internal-expenses?id=${encodeURIComponent(id)}`,
                { method: "DELETE" }
            )
            if (result.ok) {
                toast.success(lang === "ar" ? "تم الحذف" : "Deleted")
                setConfirmDeleteId(null)
                load()
            } else {
                toastAdminError(result.error, lang === "ar" ? "فشل الحذف" : "Failed to delete")
            }
        } catch {
            toast.error(lang === "ar" ? "فشل الحذف" : "Failed to delete")
        }
    }

    const categoryLabel = (code: string | null) => {
        if (!code) return "-"
        const c = CATEGORIES.find((x) => x.value === code)
        if (!c) return code
        return lang === "ar" ? c.ar : c.en
    }

    return (
        <div className="space-y-8 w-full max-w-none">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold">{lang === "ar" ? "مصروفات خاصة" : "Internal expenses"}</h1>
                    <p className="text-muted-foreground mt-2 max-w-xl text-sm leading-relaxed">
                        {lang === "ar"
                            ? "مصروفات تشغيلية أو مشتركة بينكم (مستودع، نقل، …)، سجل مالي منفصل؛ لا تغيّر مخزون المنتجات ولا تستبدل «المشتريات» من الموردين."
                            : "Shared or operational costs (warehouse, transport, etc.). Separate ledger, does not change product stock; not a substitute for Purchases from suppliers."}
                    </p>
                </div>
                <Button
                    onClick={openCreate}
                    className="bg-[#0066FF] hover:bg-blue-600 text-primary-foreground rounded-2xl h-12 px-6 gap-2"
                >
                    <Plus className="w-5 h-5" />
                    {lang === "ar" ? "مصروف جديد" : "New expense"}
                </Button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-card border border-border rounded-2xl p-6">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                        {lang === "ar" ? "إجمالي المسجّل" : "Total recorded"}
                    </p>
                    <p className="text-2xl font-black text-foreground mt-2">
                        {totalRecorded.toLocaleString(
                            lang === "ar" ? "ar-EG" : "en-US",
                            { minimumFractionDigits: 2, maximumFractionDigits: 2 }
                        )}{" "}
                        {currencyLabel(lang)}
                    </p>
                </div>
                <div className="bg-card border border-border rounded-2xl p-6">
                    <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                        {lang === "ar" ? "عدد السجلات" : "Entries"}
                    </p>
                    <p className="text-2xl font-black text-[#0066FF] mt-2">
                        {allCount}
                    </p>
                </div>
            </div>

            <Input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                placeholder={lang === "ar" ? "ابحث بالبيان أو التصنيف..." : "Search by title or category..."}
                className="w-full sm:w-80 rounded-2xl"
                aria-label={lang === "ar" ? "بحث في المصروفات" : "Search expenses"}
            />

            <div className="bg-card border border-border rounded-2xl overflow-hidden">
                {isLoading ? (
                    <div className="py-20 flex justify-center">
                        <Loader2 className="w-8 h-8 animate-spin text-[#0066FF]" />
                    </div>
                ) : rows.length === 0 ? (
                    <div className="py-16 text-center text-muted-foreground/60 text-sm">
                        {lang === "ar"
                            ? "لا توجد مصروفات بعد."
                            : "No internal expenses yet."}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground">
                                    <th className="text-start px-4 py-3">
                                        {lang === "ar" ? "التاريخ" : "Date"}
                                    </th>
                                    <th className="text-start px-4 py-3">
                                        {lang === "ar" ? "البيان" : "Title"}
                                    </th>
                                    <th className="text-start px-4 py-3">
                                        {lang === "ar" ? "التصنيف" : "Category"}
                                    </th>
                                    <th className="text-end px-4 py-3">
                                        {lang === "ar" ? "المبلغ" : "Amount"}
                                    </th>
                                    <th className="text-end px-4 py-3 w-24">
                                        {lang === "ar" ? "إجراءات" : "Actions"}
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/50">
                                {rows.map((r, i) => (
                                    <motion.tr
                                        key={r.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: i * 0.02 }}
                                        className="hover:bg-accent/30"
                                    >
                                        <td className="px-4 py-3 text-muted-foreground/70 whitespace-nowrap">
                                            {new Date(
                                                r.spentAt
                                            ).toLocaleDateString(
                                                lang === "ar" ? "ar-EG" : "en-US"
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="font-medium text-foreground">
                                                {r.title}
                                            </span>
                                            {r.notes && (
                                                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                                                    {r.notes}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {categoryLabel(r.category)}
                                        </td>
                                        <td className="px-4 py-3 text-end font-bold text-emerald-400 whitespace-nowrap">
                                            {Number(r.amount).toFixed(2)} {currencyLabel(lang)}
                                        </td>
                                        <td className="px-4 py-3 text-end">
                                            <div className="flex justify-end gap-1">
                                                <Button aria-label={lang === "ar" ? "تعديل" : "Edit"} variant="bare"
                                                    type="button"
                                                    onClick={() => openEdit(r)}
                                                    className="p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-accent/50"
                                                    title={lang === "ar" ? "تعديل" : "Edit"}
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button aria-label={lang === "ar" ? "حذف" : "Delete"} variant="bare"
                                                    type="button"
                                                    onClick={() => setConfirmDeleteId(r.id)}
                                                    className="p-2 rounded-lg border border-border text-muted-foreground hover:text-red-400 hover:bg-red-500/10"
                                                    title={lang === "ar" ? "حذف" : "Delete"}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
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
            {isModalOpen && (
                <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
                    <motion.div
                        initial={{ scale: 0.96, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="w-full max-w-md bg-card border border-border rounded-2xl shadow-none overflow-hidden"
                    >
                        <div className="p-5 border-b border-border flex items-center justify-between">
                            <h3 className="font-bold flex items-center gap-2">
                                <Wallet className="w-5 h-5 text-[#0066FF]" />
                                {editingId
                                    ? lang === "ar"
                                        ? "تعديل مصروف"
                                        : "Edit expense"
                                    : lang === "ar"
                                      ? "مصروف جديد"
                                      : "New expense"}
                            </h3>
                            <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare"
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 rounded-lg hover:bg-accent/50"
                            >
                                <X className="w-4 h-4" />
                            </Button>
                        </div>
                        <form onSubmit={submit} className="p-5 space-y-4">
                            <div>
                                <Label variant="bare" htmlFor="internal-expenses-field-1" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                    {lang === "ar" ? "البيان" : "Title"}
                                </Label>
                                <Input variant="bare" id="internal-expenses-field-1"
                                    required
                                    value={form.title}
                                    onChange={(e) =>
                                        setForm((f) => ({
                                            ...f,
                                            title: e.target.value,
                                        }))
                                    }
                                    className="mt-1 w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-[#0066FF]"
                                    placeholder={
                                        lang === "ar"
                                            ? "مثال: تأمين الشحن الداخلي"
                                            : "e.g. Internal delivery insurance"
                                    }
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label variant="bare" htmlFor="internal-expenses-field-2" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                        {lang === "ar" ? "المبلغ (EGP)" : "Amount (EGP)"}
                                    </Label>
                                    <Input variant="bare" id="internal-expenses-field-2"
                                        required
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        value={form.amount}
                                        onChange={(e) =>
                                            setForm((f) => ({
                                                ...f,
                                                amount: e.target.value,
                                            }))
                                        }
                                        className="mt-1 w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-[#0066FF]"
                                    />
                                </div>
                                <div>
                                    <Label variant="bare" htmlFor="internal-expenses-field-3" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                                        <Calendar className="w-3 h-3" />
                                        {lang === "ar" ? "التاريخ" : "Date"}
                                    </Label>
                                    <Input variant="bare" id="internal-expenses-field-3"
                                        type="date"
                                        value={form.spentAt}
                                        onChange={(e) =>
                                            setForm((f) => ({
                                                ...f,
                                                spentAt: e.target.value,
                                            }))
                                        }
                                        className="mt-1 w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-[#0066FF]"
                                    />
                                </div>
                            </div>
                            <div>
                                <Label variant="bare" htmlFor="internal-expenses-field-4" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                                    <Tag className="w-3 h-3" />
                                    {lang === "ar" ? "التصنيف" : "Category"}
                                </Label>
                                <NativeSelect id="internal-expenses-field-4"
                                    value={form.category}
                                    onChange={(e) =>
                                        setForm((f) => ({
                                            ...f,
                                            category: e.target.value,
                                        }))
                                    }
                                    className="mt-1 w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-[#0066FF]"
                                >
                                    {CATEGORIES.map((c) => (
                                        <option key={c.value || "none"} value={c.value}>
                                            {lang === "ar" ? c.ar : c.en}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div>
                                <Label variant="bare" htmlFor="internal-expenses-field-5" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                                    {lang === "ar" ? "ملاحظات" : "Notes"}
                                </Label>
                                <Textarea variant="bare" id="internal-expenses-field-5"
                                    value={form.notes}
                                    onChange={(e) =>
                                        setForm((f) => ({
                                            ...f,
                                            notes: e.target.value,
                                        }))
                                    }
                                    rows={3}
                                    className="mt-1 w-full bg-secondary border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-[#0066FF] resize-none"
                                />
                            </div>
                            <Button
                                type="submit"
                                disabled={isSaving}
                                className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-blue-600 font-bold"
                            >
                                {isSaving ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : editingId ? (
                                    lang === "ar" ? "حفظ التعديل" : "Save changes"
                                ) : (
                                    lang === "ar" ? "حفظ" : "Save"
                                )}
                            </Button>
                        </form>
                    </motion.div>
                </div>
            )}
            <ConfirmDialog
                isOpen={confirmDeleteId !== null}
                onConfirm={() => confirmDeleteId && remove(confirmDeleteId)}
                onCancel={() => setConfirmDeleteId(null)}
                title={lang === "ar" ? "حذف المصروف؟" : "Delete expense?"}
                message={lang === "ar" ? "هل أنت متأكد من حذف هذا المصروف نهائياً؟" : "Are you sure you want to permanently delete this expense record?"}
                confirmText={lang === "ar" ? "حذف" : "Delete"}
                cancelText={lang === "ar" ? "إلغاء" : "Cancel"}
                danger
            />

        </div>
    )
}
