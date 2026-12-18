"use client"

import { useState, useEffect, useRef, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { motion, AnimatePresence } from "motion/react"
import { FileText, Plus, Loader2, Eye, Trash2, X, Mail, Package, FileDown, Edit2 } from "lucide-react"
import { Button } from "@/components/ui/actions/button"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import Image from "next/image"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { Textarea } from "@/components/ui/forms/textarea"
import { currencyLabel, statusLabel } from "@/lib/shared/admin-labels"

type QuotationLine = {
    description: string
    price: number
    quantity: number
    productId?: string
    maxStock?: number
}

function AdminQuotationsContent() {
    const { lang } = useLanguage()
    const searchParams = useSearchParams()
    const urlUserId = searchParams.get("userId")
    const [quotations, setQuotations] = useState<any[]>([])
    const [companies, setCompanies] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [listTotal, setListTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [viewQuotation, setViewQuotation] = useState<any>(null)
    const [editQuotation, setEditQuotation] = useState<any>(null)
    const [isSendingMail, setIsSendingMail] = useState<string | null>(null)
    const [confirmSend, setConfirmSend] = useState<any>(null)
    const [confirmConvert, setConfirmConvert] = useState<any>(null)
    const [isConverting, setIsConverting] = useState(false)
    
    // Form state
    const [formData, setFormData] = useState({
        quotationNo: "",
        userId: "",
        notes: "",
        validUntil: "",
        status: "PENDING",
        tax: 0,
        discount: 0
    })

    const [storeProducts, setStoreProducts] = useState<any[]>([])
    const [quotationItems, setQuotationItems] = useState<QuotationLine[]>([
        { description: "", price: 0, quantity: 1 },
    ])

    const [confirmAction, setConfirmAction] = useState<{ isOpen: boolean, id: string | null, action: 'delete' | 'status' | null, statusValue?: string }>({ isOpen: false, id: null, action: null })

    useEffect(() => {
        fetchQuotations()
        fetchCompanies()
    }, [])

    const deepLinkHandledRef = useRef(false)
    useEffect(() => {
        // Open the create modal once for a deep link, and only when
        // the linked user is actually in the picker list.
        if (deepLinkHandledRef.current) return
        if (urlUserId && companies.length > 0) {
            deepLinkHandledRef.current = true
            if (companies.some((c: any) => c.id === urlUserId)) {
                setFormData(prev => ({ ...prev, userId: urlUserId }))
                setIsModalOpen(true)
            }
        }
    }, [urlUserId, companies])

    useEffect(() => {
        if (!isModalOpen) return
        adminFetch<unknown[]>("/api/products").then((result) => {
            if (!result.ok) {
                setStoreProducts([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل المنتجات" : "Failed to load products")
                return
            }
            setStoreProducts(ensureArray(result.data))
        })
    }, [isModalOpen, lang])

    const eligibleStoreProducts = storeProducts.filter(
        (p) => p.active && Number(p.stock) > 0
    )

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchQuotations()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, search])

    const fetchQuotations = async () => {
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (search.trim()) params.set("search", search.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/quotations?${params.toString()}`
            )
            if (!result.ok || !result.data) {
                setQuotations([])
                setListTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل القائمة" : "Failed to load the list")
                return
            }
            setQuotations(ensureArray(result.data.items))
            setListTotal(result.data.total ?? 0)
            setTotalPages(result.data.totalPages ?? 1)
            const summary = result.data.summary as { allCount?: number } | undefined
            setAllCount(summary?.allCount ?? result.data.total ?? 0)
        } finally {
            setIsLoading(false)
        }
    }

    const fetchCompanies = async () => {
        try {
            const result = await adminFetch<any[]>("/api/admin/customers")
            if (!result.ok) {
                setCompanies([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل العملاء" : "Failed to load customers")
                return
            }
            setCompanies(ensureArray<any>(result.data).filter(u => u.role === "COMPANY" || u.role === "CUSTOMER"))
        } catch (err) {
            toast.error(lang === 'ar' ? "فشل تحميل العملاء" : "Failed to load customers")
        }
    }

    const addItem = () => {
        setQuotationItems([
            ...quotationItems,
            { description: "", price: 0, quantity: 1 },
        ])
    }

    const applyProductToRow = (index: number, productId: string) => {
        const next = [...quotationItems]
        if (!productId) {
            next[index] = {
                ...next[index],
                productId: undefined,
                maxStock: undefined,
            }
            setQuotationItems(next)
            return
        }
        const p = storeProducts.find((x) => x.id === productId)
        if (!p || Number(p.stock) < 1) {
            toast.error(
                lang === "ar"
                    ? "المنتج غير متاح"
                    : "Product unavailable or out of stock"
            )
            return
        }
        const unit = p.discountPrice || p.price
        const desc = lang === "ar" ? p.nameAr || p.name : p.name
        const q = Math.min(
            Math.max(1, Number(next[index].quantity) || 1),
            Number(p.stock)
        )
        next[index] = {
            ...next[index],
            description: desc,
            price: unit,
            quantity: q,
            productId: p.id,
            maxStock: Number(p.stock),
        }
        setQuotationItems(next)
    }

    const removeItem = (index: number) => {
        setQuotationItems(quotationItems.filter((_, i) => i !== index))
    }

    const updateItem = (index: number, field: string, value: string | number) => {
        const newItems = [...quotationItems]
        const cur = { ...newItems[index] }
        if (field === "quantity") {
            let q = parseInt(String(value), 10)
            if (!Number.isFinite(q) || q < 1) q = 1
            if (cur.productId != null && cur.maxStock != null) {
                q = Math.min(q, cur.maxStock)
            }
            cur.quantity = q
        } else if (field === "price") {
            cur.price = Number(value)
        } else if (field === "description") {
            cur.description = String(value)
        }
        newItems[index] = cur
        setQuotationItems(newItems)
    }

    const calculateTotals = () => {
        const subtotal = quotationItems.reduce((acc, item) => acc + (Number(item.price) * Number(item.quantity)), 0)
        const taxAmount = (subtotal * Number(formData.tax)) / 100
        const total = subtotal + taxAmount - Number(formData.discount)
        return { subtotal, taxAmount, total: total > 0 ? total : 0 }
    }

    const { subtotal, taxAmount, total } = calculateTotals()

    const [isSaving, setIsSaving] = useState(false)

    const handleCreateQuotation = async (e: React.FormEvent) => {
        e.preventDefault()
        if (isSaving) return
        setIsSaving(true)

        const isEditing = !!editQuotation;
        if (!formData.userId) {
            toast.error(lang === 'ar' ? "يرجى ملء جميع الحقول المطلوبة" : "Please fill all required fields")
            { setIsSaving(false); return; }
        }

        if (
            quotationItems.some(
                (i) =>
                    !String(i.description).trim() ||
                    Number(i.price) < 0 ||
                    Number(i.quantity) < 1
            )
        ) {
            toast.error(lang === 'ar' ? "يرجى مراجعة تفاصيل العناصر" : "Please check item details")
            { setIsSaving(false); return; }
        }

        try {
            const payload = {
                ...formData,
                amount: total,
                subtotal,
                tax: formData.tax,
                discount: formData.discount,
                items: quotationItems.map(({ description, price, quantity, productId }) => ({
                    description,
                    price,
                    quantity,
                    ...(productId ? { productId } : {}),
                })),
            }

            const result = await adminFetch("/api/admin/quotations", {
                method: isEditing ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(isEditing ? { ...payload, id: editQuotation.id } : payload)
            })

            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "فشل حفظ عرض السعر" : "Failed to save quotation")
                return
            }
            {
                toast.success(isEditing
                    ? (lang === 'ar' ? "تم تحديث عرض السعر بنجاح" : "Quotation updated successfully")
                    : (lang === 'ar' ? "تم إنشاء عرض السعر بنجاح" : "Quotation created successfully")
                )
                setIsModalOpen(false)
                setEditQuotation(null)
                setFormData({
                    quotationNo: "",
                    userId: "",
                    notes: "",
                    validUntil: "",
                    status: "PENDING",
                    tax: 0,
                    discount: 0
                })
                setQuotationItems([{ description: "", price: 0, quantity: 1 }])
                fetchQuotations()
            }
        } catch (err) {
            toast.error(lang === 'ar' ? "حدث خطأ ما" : "Something went wrong")
        } finally {
            setIsSaving(false)
        }
    }

    const handleDeleteQuotation = async (id: string) => {
        try {
            const result = await adminFetch(`/api/admin/quotations?id=${id}`, { method: "DELETE" })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "فشل الحذف" : "Failed to delete")
                return
            }
            {
                toast.success(lang === 'ar' ? "تم الحذف بنجاح" : "Quotation deleted successfully")
                fetchQuotations()
                setConfirmAction({ isOpen: false, id: null, action: null })
            }
        } catch (err) {
            toast.error(lang === 'ar' ? "فشل الحذف" : "Failed to delete")
        }
    }

    const handleStatusUpdate = async (id: string, newStatus: string) => {
        try {
            const result = await adminFetch("/api/admin/quotations", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id, status: newStatus })
            })

            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "فشل تحديث الحالة" : "Failed to update status")
                return
            }
            {
                toast.success(lang === 'ar' ? "تم تحديث الحالة بنجاح" : "Status updated successfully")
                fetchQuotations()
                setConfirmAction({ isOpen: false, id: null, action: null })
                if (viewQuotation && viewQuotation.id === id) {
                    setViewQuotation({...viewQuotation, status: newStatus})
                }
            }
        } catch (err) {
            toast.error(lang === 'ar' ? "فشل تحديث الحالة" : "Failed to update status")
        }
    }

    const sendEmail = async (id: string) => {
        setIsSendingMail(id)
        try {
            const result = await adminFetch("/api/admin/quotations/send", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id })
            })
            if (result.ok) {
                toast.success(lang === 'ar' ? "تم إرسال الإيميل بنجاح" : "Email sent successfully")
                fetchQuotations()
                if (viewQuotation && viewQuotation.id === id) {
                    setViewQuotation({...viewQuotation, status: 'SENT'})
                }
            } else {
                toastAdminError(result.error, lang === 'ar' ? "فشل إرسال الإيميل" : "Failed to send email")
            }
        } catch (err) {
            toast.error(lang === 'ar' ? "خطأ في إرسال الإيميل" : "Error sending email")
        } finally {
            setIsSendingMail(null)
        }
    }

    // Phase 2 (C-10): approved quotation to invoice, once. The
    // server blocks a second invoice for the same quotation.
    const convertToInvoice = async (q: any) => {
        setIsConverting(true)
        try {
            const result = await adminFetch<any>("/api/admin/quotations/convert", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: q.id })
            })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "فشل إنشاء الفاتورة" : "Failed to create invoice")
                return
            }
            const invoiceNo = result.data?.invoice?.invoiceNo
            toast.success(lang === 'ar'
                ? `تم إنشاء الفاتورة ${invoiceNo || ''} من عرض السعر`
                : `Invoice ${invoiceNo || ''} created from this quotation`)
            setConfirmConvert(null)
        } finally {
            setIsConverting(false)
        }
    }

    const downloadQuotationPdf = async (id: string, quotationNo: string) => {
        try {
            const res = await fetch(
                `/api/admin/quotations/pdf?id=${encodeURIComponent(id)}&lang=${lang}`
            )
            if (!res.ok) {
                const err = await res.json().catch(() => ({}))
                toast.error(
                    err.error || err.message ||
                        (lang === "ar"
                            ? "تعذر تنزيل الملف"
                            : "PDF download failed")
                )
                return
            }
            const blob = await res.blob()
            const url = URL.createObjectURL(blob)
            const a = document.createElement("a")
            a.href = url
            a.download = `Quotation-${quotationNo}.pdf`
            document.body.appendChild(a)
            a.click()
            a.remove()
            URL.revokeObjectURL(url)
            toast.success(lang === "ar" ? "تم تنزيل PDF" : "PDF downloaded")
        } catch {
            toast.error(lang === "ar" ? "حدث خطأ" : "Download error")
        }
    }

    const statusColors: Record<string, string> = {
        PENDING: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
        SENT: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
        APPROVED: 'bg-green-500/10 text-green-500 border-green-500/20',
        REJECTED: 'bg-red-500/10 text-red-500 border-red-500/20',
        EXPIRED: 'bg-zinc-500/10 text-muted-foreground border-zinc-500/20',
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'إدارة عروض السعر' : 'Quotation Management'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'قم بإنشاء وإدارة عروض السعر للشركات.' : 'Create and manage quotations for companies.'}</p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-border px-4 py-2 rounded-2xl">
                        <FileText className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{allCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'عرض سعر' : 'quotations'}</span>
                    </div>
                    <Button
                        onClick={() => {
                            setEditQuotation(null)
                            setFormData({
                                quotationNo: "",
                                userId: "",
                                notes: "",
                                validUntil: "",
                                status: "PENDING",
                                tax: 0,
                                discount: 0
                            })
                            setQuotationItems([{ description: "", price: 0, quantity: 1 }])
                            setIsModalOpen(true)
                        }}
                        className="bg-[#0066FF] hover:bg-blue-600 rounded-2xl h-12 px-6 flex items-center gap-2 group shadow-lg text-primary-foreground shadow-blue-500/20"
                    >
                        <Plus className="w-5 h-5 transition-transform group-hover:rotate-90" />
                        {lang === 'ar' ? 'عرض سعر جديد' : 'New Quotation'}
                    </Button>
                </div>
            </div>

            <Input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                placeholder={lang === 'ar' ? 'ابحث برقم عرض السعر أو العميل...' : 'Search by quotation number or customer...'}
                className="w-full sm:w-80 rounded-2xl"
                aria-label={lang === 'ar' ? 'بحث' : 'Search'}
            />

            {/* Quotations List */}
            <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-none">
                {isLoading ? (
                    <div className="py-20 text-center">
                        <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto" />
                    </div>
                ) : quotations.length === 0 ? (
                    <div className="py-20 text-center">
                        <FileText className="w-10 h-10 text-foreground/50 mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground/60">{lang === 'ar' ? 'لا توجد عروض سعر' : 'No quotations found'}</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-border bg-muted/50">
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'رقم العرض' : 'Quotation No'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'العميل' : 'Client'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'المبلغ' : 'Amount'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-start">{lang === 'ar' ? 'تاريخ الانتهاء' : 'Valid Until'}</th>
                                    <th className="px-6 py-4 text-muted-foreground text-[10px] font-bold uppercase tracking-wider text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {quotations.map((q, i) => (
                                    <motion.tr
                                        key={q.id}
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: i * 0.03 }}
                                        className="hover:bg-muted/50 transition-all cursor-pointer"
                                        onClick={() => setViewQuotation(q)}
                                    >
                                        <td className="px-6 py-4">
                                            <span className="text-xs font-mono font-bold text-[#0066FF]">{q.quotationNo}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div>
                                                <p className="text-sm font-medium">{q.user?.name || 'N/A'}</p>
                                                <p className="text-[10px] text-muted-foreground">{q.user?.email}</p>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-sm font-bold">{q.amount} {currencyLabel(lang)}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <NativeSelect aria-label={lang === 'ar' ? "حالة عرض السعر" : "Quotation status"}
                                                value={q.status}
                                                onClick={e => e.stopPropagation()}
                                                onChange={(e) => {
                                                    setConfirmAction({
                                                        isOpen: true,
                                                        id: q.id,
                                                        action: 'status',
                                                        statusValue: e.target.value
                                                    })
                                                }}
                                                className={`text-[10px] px-2.5 py-1 rounded-md border font-bold outline-none cursor-pointer ${statusColors[q.status] || statusColors.PENDING}`}
                                            >
                                                <option className="bg-card" value="PENDING">{statusLabel("PENDING", lang)}</option>
                                                <option className="bg-card" value="SENT">{statusLabel("SENT", lang)}</option>
                                                <option className="bg-card" value="APPROVED">{statusLabel("APPROVED", lang)}</option>
                                                <option className="bg-card" value="REJECTED">{statusLabel("REJECTED", lang)}</option>
                                                <option className="bg-card" value="EXPIRED">{statusLabel("EXPIRED", lang)}</option>
                                            </NativeSelect>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-xs text-muted-foreground">{q.validUntil ? new Date(q.validUntil).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US') : 'N/A'}</span>
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <div className="flex items-center justify-end gap-2">
                                                <Button variant="bare"
                                                    onClick={(e) => { e.stopPropagation(); setConfirmSend(q); }}
                                                    disabled={isSendingMail === q.id}
                                                    title={lang === 'ar' ? 'إرسال إيميل' : 'Send Email'}
                                                    className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-500 hover:bg-blue-500/20 transition-all disabled:opacity-50"
                                                >
                                                    {isSendingMail === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                                                </Button>
                                                <Button aria-label={lang === 'ar' ? 'تنزيل PDF' : 'Download PDF'} variant="bare"
                                                    onClick={(e) => { e.stopPropagation(); downloadQuotationPdf(q.id, q.quotationNo); }}
                                                    title={lang === 'ar' ? 'تنزيل PDF' : 'Download PDF'}
                                                    className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all"
                                                >
                                                    <FileDown className="w-3.5 h-3.5" />
                                                </Button>
                                                {q.status === 'APPROVED' && (
                                                    <Button aria-label={lang === 'ar' ? 'تحويل إلى فاتورة' : 'Convert to Invoice'} variant="bare"
                                                        onClick={(e) => { e.stopPropagation(); setConfirmConvert(q); }}
                                                        title={lang === 'ar' ? 'تحويل إلى فاتورة' : 'Convert to Invoice'}
                                                        className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 hover:bg-emerald-500/20 transition-all"
                                                    >
                                                        <FileText className="w-3.5 h-3.5" />
                                                    </Button>
                                                )}
                                                <Button aria-label={lang === 'ar' ? "تعديل" : "Edit"} variant="bare"
                                                    onClick={(e) => { 
                                                        e.stopPropagation(); 
                                                        setEditQuotation(q);
                                                        setFormData({
                                                            quotationNo: q.quotationNo,
                                                            userId: q.userId || "",
                                                            notes: q.notes || "",
                                                            validUntil: q.validUntil ? new Date(q.validUntil).toISOString().split('T')[0] : "",
                                                            status: q.status || "PENDING",
                                                            tax: q.tax || 0,
                                                            discount: q.discount || 0
                                                        });
                                                        setQuotationItems(q.items && Array.isArray(q.items) ? q.items : [{ description: "", price: 0, quantity: 1 }]);
                                                        setIsModalOpen(true);
                                                    }}
                                                    className="p-2 rounded-lg bg-muted border border-border text-muted-foreground hover:text-foreground transition-all"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button aria-label={lang === 'ar' ? "عرض التفاصيل" : "View details"} variant="bare"
                                                    onClick={(e) => { e.stopPropagation(); setViewQuotation(q); }}
                                                    className="p-2 rounded-lg bg-muted border border-border text-muted-foreground hover:text-foreground transition-all"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare"
                                                    onClick={(e) => { e.stopPropagation(); setConfirmAction({ isOpen: true, id: q.id, action: 'delete' }); }}
                                                    className="p-2 rounded-lg bg-muted border border-border text-muted-foreground hover:text-red-500 transition-all font-medium"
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

            {/* Create Quotation Modal */}
            <AdminPagination
                page={page}
                totalPages={totalPages}
                total={listTotal}
                lang={lang}
                onPageChange={setPage}
            />
            <AnimatePresence>
                {isModalOpen && (
                    <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl bg-black/80">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-none"
                        >
                            <div className="sticky top-0 z-10 bg-card/80 backdrop-blur-md p-6 border-b border-border flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                    <Image src="/nexit-logo.png" alt="NexIT" width={100} height={32} className="object-contain" />
                                    <div className="h-6 w-px bg-border" />
                                    <h3 className="font-bold">{editQuotation ? (lang === 'ar' ? 'تعديل عرض السعر' : 'Edit Quotation') : (lang === 'ar' ? 'إنشاء عرض سعر جديد' : 'Create New Quotation')}</h3>
                                </div>
                                <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" onClick={() => { setIsModalOpen(false); setEditQuotation(null); }} className="p-2 hover:bg-muted rounded-lg transition-all"><X className="w-4 h-4" /></Button>
                            </div>
                            <form onSubmit={handleCreateQuotation} className="p-6 space-y-6">
                                
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label variant="bare" htmlFor="quotations-field-1" className="text-xs text-muted-foreground font-bold uppercase">{lang === 'ar' ? 'رقم العرض' : 'Quotation Number'}</Label>
                                        <Input variant="bare" id="quotations-field-1"
                                            type="text"
                                            value={formData.quotationNo}
                                            onChange={e => setFormData({ ...formData, quotationNo: e.target.value })}
                                            placeholder={lang === 'ar' ? 'اتركه فارغاً ليصدر النظام الرقم التالي' : 'Leave blank and the system issues the next number'}
                                            className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:border-[#0066FF] outline-none transition-all"
                                            required
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label variant="bare" htmlFor="quotations-field-2" className="text-xs text-muted-foreground font-bold uppercase">{lang === 'ar' ? 'تاريخ الصلاحية' : 'Valid Until'}</Label>
                                        <Input variant="bare" id="quotations-field-2"
                                            type="date"
                                            value={formData.validUntil}
                                            onChange={e => setFormData({ ...formData, validUntil: e.target.value })}
                                            className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:border-[#0066FF] outline-none transition-all"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label variant="bare" htmlFor="quotations-field-3" className="text-xs text-muted-foreground font-bold uppercase">{lang === 'ar' ? 'الشركة / العميل' : 'Company / Client'}</Label>
                                        <NativeSelect id="quotations-field-3"
                                            value={formData.userId}
                                            onChange={e => setFormData({ ...formData, userId: e.target.value })}
                                            className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:border-[#0066FF] outline-none transition-all"
                                            required
                                        >
                                            <option value="">{lang === 'ar' ? 'اختر عميلاً...' : 'Select a client...'}</option>
                                            {companies.map(c => (
                                                <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
                                            ))}
                                        </NativeSelect>
                                    </div>
                                    <div className="space-y-2">
                                        <Label variant="bare" htmlFor="quotations-field-4" className="text-xs text-muted-foreground font-bold uppercase">{lang === 'ar' ? 'الحالة' : 'Status'}</Label>
                                        <NativeSelect id="quotations-field-4"
                                            value={formData.status}
                                            onChange={e => setFormData({ ...formData, status: e.target.value })}
                                            className={`w-full bg-background border rounded-xl px-4 py-3 text-sm focus:border-[#0066FF] outline-none transition-all ${statusColors[formData.status]}`}
                                        >
                                            <option value="PENDING">{statusLabel("PENDING", lang)}</option>
                                            <option value="SENT">{statusLabel("SENT", lang)}</option>
                                            <option value="APPROVED">{statusLabel("APPROVED", lang)}</option>
                                            <option value="REJECTED">{statusLabel("REJECTED", lang)}</option>
                                            <option value="EXPIRED">{statusLabel("EXPIRED", lang)}</option>
                                        </NativeSelect>
                                    </div>
                                </div>

                                {/* Items Section */}
                                <div className="space-y-4 pt-4 border-t border-border">
                                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                                        <h4 className="text-sm font-bold uppercase tracking-widest text-[#0066FF]">{lang === 'ar' ? 'عناصر العرض' : 'Quotation Items'}</h4>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button variant="bare" type="button" onClick={addItem} className="text-xs flex items-center gap-1 bg-muted hover:bg-muted/80 px-3 py-1.5 rounded-lg transition-colors border border-border font-medium">
                                                <Plus className="w-3 h-3" /> {lang === 'ar' ? 'سطر يدوي' : 'Add line'}
                                            </Button>
                                            <span className="text-[10px] text-muted-foreground uppercase hidden sm:inline">{lang === 'ar' ? 'أو' : 'or'}</span>
                                            <div className="flex items-center gap-1.5 text-xs bg-background border border-border rounded-lg px-2 py-1">
                                                <Package className="w-3.5 h-3.5 text-[#0066FF]" />
                                                <NativeSelect aria-label={lang === 'ar' ? "إضافة من منتجات المتجر" : "Add from store catalog"}
                                                    defaultValue=""
                                                    onChange={(e) => {
                                                        const pid = e.target.value
                                                        if (!pid) return
                                                        setQuotationItems((prev) => {
                                                            const p = storeProducts.find((x) => x.id === pid)
                                                            if (!p || !p.active || Number(p.stock) < 1) return prev
                                                            const unit = p.discountPrice || p.price
                                                            const desc = lang === "ar" ? p.nameAr || p.name : p.name
                                                            return [
                                                                ...prev,
                                                                {
                                                                    description: desc,
                                                                    price: unit,
                                                                    quantity: 1,
                                                                    productId: p.id,
                                                                    maxStock: Number(p.stock),
                                                                },
                                                            ]
                                                        })
                                                        e.target.value = ""
                                                    }}
                                                    className="bg-transparent text-foreground text-xs py-1.5 ps-1 pe-6 outline-none cursor-pointer max-w-[200px] sm:max-w-[260px]"
                                                >
                                                    <option value="">{lang === 'ar' ? 'إضافة من منتجات المتجر…' : 'Add from store catalog…'}</option>
                                                    {eligibleStoreProducts.map((p) => (
                                                        <option key={p.id} value={p.id}>
                                                            {lang === "ar" ? p.nameAr || p.name : p.name} ({p.stock} {lang === "ar" ? "متوفر" : "avail"})
                                                        </option>
                                                    ))}
                                                </NativeSelect>
                                            </div>
                                        </div>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground">
                                        {lang === 'ar'
                                            ? 'المنتجات الظاهرة هنا فقط النشطة وبها مخزون. يمكنك دمج أسطر يدوية وأسطر من المتجر.'
                                            : 'Only active in-stock products are listed. Mix manual lines and store products.'}
                                    </p>
                                    <div className="space-y-3">
                                        {quotationItems.map((item, index) => (
                                            <div key={index} className="flex flex-col gap-2 sm:flex-row sm:gap-3 sm:items-start bg-muted/50 p-3 rounded-xl border border-border">
                                                <div className="flex-1 space-y-2 min-w-0">
                                                    <Label variant="bare" htmlFor={`quotations-field-5-${index}`} className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                                                        <Package className="w-3 h-3 text-muted-foreground" />
                                                        {lang === 'ar' ? 'ربط بمنتج (اختياري)' : 'Link store product (optional)'}
                                                    </Label>
                                                    <NativeSelect id={`quotations-field-5-${index}`}
                                                        value={item.productId || ""}
                                                        onChange={(e) => applyProductToRow(index, e.target.value)}
                                                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:border-[#0066FF] outline-none transition-all"
                                                    >
                                                        <option value="">{lang === 'ar' ? 'سطر مخصص / خدمة' : 'Custom line / service'}</option>
                                                        {eligibleStoreProducts.map((p) => (
                                                            <option key={p.id} value={p.id}>
                                                                {lang === "ar" ? p.nameAr || p.name : p.name}
                                                            </option>
                                                        ))}
                                                    </NativeSelect>
                                                    <Input aria-label={lang === 'ar' ? 'وصف المنتج / الخدمة' : 'Service / Product Description'} variant="bare" type="text" placeholder={lang === 'ar' ? 'وصف المنتج / الخدمة' : 'Service / Product Description'} value={item.description} onChange={(e) => updateItem(index, 'description', e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:border-[#0066FF] outline-none transition-all" required />
                                                    {item.productId != null && item.maxStock != null && (
                                                        <p className="text-[10px] text-muted-foreground">
                                                            {lang === 'ar' ? `الحد الأقصى للكمية: ${item.maxStock}` : `Max quantity: ${item.maxStock}`}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex gap-3 sm:contents">
                                                    <div className="w-24 space-y-2">
                                                        <Label variant="bare" htmlFor="quotations-field-6" className="text-[9px] font-bold text-muted-foreground uppercase block sm:hidden">{lang === 'ar' ? 'السعر' : 'Price'}</Label>
                                                        <Input variant="bare" id="quotations-field-6" type="number" placeholder={lang === 'ar' ? 'السعر' : 'Price'} value={item.price} onChange={(e) => updateItem(index, 'price', e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:border-[#0066FF] outline-none transition-all text-center" min={0} required />
                                                    </div>
                                                    <div className="w-20 space-y-2">
                                                        <Label variant="bare" htmlFor="quotations-field-7" className="text-[9px] font-bold text-muted-foreground uppercase block sm:hidden">{lang === 'ar' ? 'كمية' : 'Qty'}</Label>
                                                        <Input variant="bare" id="quotations-field-7" type="number" placeholder={lang === 'ar' ? 'الكمية' : 'Qty'} value={item.quantity} onChange={(e) => updateItem(index, 'quantity', e.target.value)} className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:border-[#0066FF] outline-none transition-all text-center" min={1} required />
                                                    </div>
                                                    <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare" type="button" onClick={() => removeItem(index)} disabled={quotationItems.length === 1} className={`p-2 rounded-lg self-end sm:self-start sm:mt-7 border border-transparent transition-colors ${quotationItems.length === 1 ? 'opacity-30 cursor-not-allowed text-muted-foreground' : 'text-muted-foreground hover:bg-red-500/10 hover:text-red-500 border-border'}`}><Trash2 className="w-4 h-4" /></Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Totals */}
                                <div className="grid grid-cols-2 gap-6 pt-4 border-t border-border">
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label variant="bare" htmlFor="quotations-field-8" className="text-xs text-muted-foreground font-bold uppercase">{lang === 'ar' ? 'الخصم (ج.م)' : 'Discount (EGP)'}</Label>
                                                <Input variant="bare" id="quotations-field-8" type="number" value={formData.discount} onChange={e => setFormData({ ...formData, discount: Number(e.target.value) })} className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:border-[#0066FF] outline-none transition-all" min={0} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label variant="bare" htmlFor="quotations-field-9" className="text-xs text-muted-foreground font-bold uppercase">{lang === 'ar' ? 'الضريبة (%)' : 'Tax (%)'}</Label>
                                                <Input variant="bare" id="quotations-field-9" type="number" value={formData.tax} onChange={e => setFormData({ ...formData, tax: Number(e.target.value) })} className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:border-[#0066FF] outline-none transition-all" min={0} max={100} />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="quotations-field-10" className="text-xs text-muted-foreground font-bold uppercase">{lang === 'ar' ? 'ملاحظات' : 'Notes'}</Label>
                                            <Textarea variant="bare" id="quotations-field-10" value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} className="w-full bg-background border border-border rounded-xl px-4 py-3 text-sm focus:border-[#0066FF] outline-none transition-all min-h-[80px]" />
                                        </div>
                                    </div>
                                    <div className="bg-muted/50 rounded-2xl p-6 border border-border flex flex-col justify-center space-y-4">
                                        <div className="flex justify-between items-center text-sm"><span className="text-muted-foreground">{lang === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}</span><span className="font-bold">{subtotal.toFixed(2)} {currencyLabel(lang)}</span></div>
                                        {Number(formData.discount) > 0 && <div className="flex justify-between items-center text-sm text-emerald-500"><span>{lang === 'ar' ? 'الخصم' : 'Discount'}</span><span className="font-bold">- {Number(formData.discount).toFixed(2)} {currencyLabel(lang)}</span></div>}
                                        {Number(formData.tax) > 0 && <div className="flex justify-between items-center text-sm text-yellow-500"><span>{lang === 'ar' ? 'الضريبة' : 'Tax'} ({formData.tax}%)</span><span className="font-bold">+ {taxAmount.toFixed(2)} {currencyLabel(lang)}</span></div>}
                                        <div className="pt-4 border-t border-border flex justify-between items-center"><span className="text-sm font-bold uppercase tracking-widest text-[#0066FF]">{lang === 'ar' ? 'الإجمالي' : 'Total'}</span><span className="text-2xl font-black text-[#0066FF]">{total.toFixed(2)} {currencyLabel(lang)}</span></div>
                                    </div>
                                </div>

                                <Button variant="bare" type="submit" disabled={isSaving} className="nexit-primary w-full">
                                    {editQuotation
                                        ? (lang === 'ar' ? 'حفظ التعديلات' : 'Save Changes')
                                        : (lang === 'ar' ? 'حفظ عرض السعر' : 'Save Quotation')
                                    }
                                </Button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* View Quotation Modal */}
            <AnimatePresence>
                {viewQuotation && (
                    <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xl bg-black/80" onClick={() => setViewQuotation(null)}>
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            onClick={e => e.stopPropagation()}
                            className="w-full max-w-3xl bg-card border border-border rounded-[2.5rem] shadow-none overflow-hidden max-h-[92vh] flex flex-col"
                        >
                            <div className="p-8 space-y-8 bg-card overflow-y-auto flex-1 invoice-print-area">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <div className="mb-8">
                                            <Image src="/nexit-logo.png" alt="NexIT" width={160} height={48} className="object-contain" priority />
                                        </div>
                                        <h2 className="text-4xl font-black mb-1 tracking-tighter">{lang === 'ar' ? 'عرض سعر' : 'QUOTATION'}</h2>
                                        <p className="text-[#0066FF] font-mono text-sm tracking-widest">#{viewQuotation.quotationNo}</p>
                                    </div>
                                    <div className="text-end space-y-1 mt-4">
                                        <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest">{lang === 'ar' ? 'تاريخ الإصدار' : 'Issue Date'}</p>
                                        <p className="text-sm font-medium border-b border-border pb-2">{new Date(viewQuotation.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}</p>
                                        {viewQuotation.validUntil && (
                                            <div className="pt-2">
                                                <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest mt-4">{lang === 'ar' ? 'تاريخ الصلاحية' : 'Valid Until'}</p>
                                                <p className="text-sm font-medium text-red-500">{new Date(viewQuotation.validUntil).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-8 py-8 border-y border-border/60">
                                    <div>
                                        <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest mb-4">From</p>
                                        <p className="font-bold text-lg text-foreground">Nexit Solutions Ltd - Engineering Excellence.</p>
                                        <p className="text-[10px] text-muted-foreground mt-1">Operational Zone - Nationwide Coverage</p>
                                        <p className="text-[10px] text-muted-foreground">Cairo, Hurghada & Global</p>
                                        <p className="text-sm text-muted-foreground mt-1 underline">sales@nexitsolu.com</p>
                                    </div>
                                    <div className="text-end">
                                        <p className="text-xs text-muted-foreground uppercase font-bold tracking-widest mb-4">{lang === 'ar' ? 'إلى عميل' : 'To Client'}</p>
                                        <p className="font-bold text-lg text-foreground">{viewQuotation.user?.name}</p>
                                        <p className="text-sm text-muted-foreground mt-1">{viewQuotation.user?.email}</p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex justify-between items-center bg-muted/30 p-4 rounded-xl border border-border text-[10px] uppercase font-bold tracking-widest text-muted-foreground">
                                        <span className="flex-1">{lang === 'ar' ? 'الوصف' : 'Description'}</span>
                                        <span className="w-20 text-center">{lang === 'ar' ? 'الكمية' : 'Qty'}</span>
                                        <span className="w-24 text-center">{lang === 'ar' ? 'السعر' : 'Price'}</span>
                                        <span className="w-24 text-end pl-4">{lang === 'ar' ? 'الإجمالي' : 'Total'}</span>
                                    </div>
                                    <div className="space-y-2">
                                        {viewQuotation.items && Array.isArray(viewQuotation.items) && viewQuotation.items.map((item: any, idx: number) => (
                                            <div key={idx} className="flex justify-between items-center p-4 bg-muted rounded-xl border border-border hover:bg-accent transition-colors">
                                                <span className="flex-1 font-bold text-sm text-foreground">{item.description}</span>
                                                <span className="w-20 text-center text-sm font-medium text-muted-foreground">{item.quantity}</span>
                                                <span className="w-24 text-center text-sm font-medium text-muted-foreground">{item.price}</span>
                                                <span className="w-24 text-end font-black text-sm text-foreground pl-4">{(item.quantity * item.price).toFixed(2)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex justify-end pt-6">
                                    <div className="w-full max-w-xs space-y-3 shrink-0">
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground">{lang === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}:</span>
                                            <span className="font-bold text-foreground">{viewQuotation.subtotal?.toFixed(2)} {currencyLabel(lang)}</span>
                                        </div>
                                        {viewQuotation.discount > 0 && (
                                            <div className="flex justify-between text-sm">
                                                <span className="text-emerald-500">{lang === 'ar' ? 'الخصم' : 'Discount'}:</span>
                                                <span className="font-bold text-emerald-500">- {viewQuotation.discount.toFixed(2)} {currencyLabel(lang)}</span>
                                            </div>
                                        )}
                                        {viewQuotation.tax > 0 && (
                                            <div className="flex justify-between text-sm">
                                                <span className="text-yellow-500">{lang === 'ar' ? 'الضريبة' : 'Tax'} ({viewQuotation.tax}%):</span>
                                                <span className="font-bold text-yellow-500">+ {((viewQuotation.subtotal * viewQuotation.tax) / 100).toFixed(2)} {currencyLabel(lang)}</span>
                                            </div>
                                        )}
                                        <div className="pt-4 border-t border-border flex justify-between items-center mt-2">
                                            <span className="text-xs text-muted-foreground font-bold uppercase tracking-widest">{lang === 'ar' ? 'الإجمالي النهائي' : 'GRAND TOTAL'}</span>
                                            <span className="text-3xl font-black text-[#0066FF]">{viewQuotation.amount} {currencyLabel(lang)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 bg-secondary border-t border-border flex justify-between gap-4 items-center rounded-b-3xl">
                                <div className="flex items-center gap-3">
                                    <span className={`px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest uppercase border ${statusColors[viewQuotation.status]}`}>{statusLabel(viewQuotation.status, lang)}</span>
                                </div>
                                <div className="flex flex-wrap gap-2 justify-end">
                                    <Button variant="bare" onClick={() => setViewQuotation(null)} className="px-6 py-2.5 rounded-xl border border-border text-muted-foreground hover:text-foreground transition-all text-sm font-bold">
                                        {lang === 'ar' ? 'إغلاق' : 'Close'}
                                    </Button>
                                    <Button variant="bare" type="button" onClick={() => downloadQuotationPdf(viewQuotation.id, viewQuotation.quotationNo)} className="flex items-center gap-2 border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-emerald-500/20 transition-all">
                                        <FileDown className="w-4 h-4" />
                                        {lang === 'ar' ? 'تحميل PDF' : 'Download PDF'}
                                    </Button>
                                    {viewQuotation.status === 'APPROVED' && (
                                        <Button variant="bare" onClick={() => setConfirmConvert(viewQuotation)} className="flex items-center gap-2 border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-emerald-500/20 transition-all">
                                            <FileText className="w-4 h-4" />
                                            {lang === 'ar' ? 'تحويل إلى فاتورة' : 'Convert to Invoice'}
                                        </Button>
                                    )}
                                    <Button variant="bare" onClick={() => setConfirmSend(viewQuotation)} disabled={isSendingMail === viewQuotation.id} className="nexit-primary flex disabled:opacity-50">
                                        {isSendingMail === viewQuotation.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                                        {lang === 'ar' ? 'إرسال بالبريد' : 'Send via Email'}
                                    </Button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <ConfirmDialog
                isOpen={!!confirmSend}
                onConfirm={() => {
                    if (confirmSend) sendEmail(confirmSend.id)
                    setConfirmSend(null)
                }}
                onCancel={() => setConfirmSend(null)}
                title={lang === 'ar' ? 'إرسال عرض السعر بالبريد؟' : 'Send quotation by email?'}
                message={confirmSend
                    ? (lang === 'ar'
                        ? `سيتم إرسال عرض السعر ${confirmSend.quotationNo} إلى ${confirmSend.user?.name || ''} (${confirmSend.user?.email || ''}).`
                        : `Quotation ${confirmSend.quotationNo} will be emailed to ${confirmSend.user?.name || ''} (${confirmSend.user?.email || ''}).`)
                    : ''}
                confirmText={lang === 'ar' ? 'إرسال' : 'Send'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
            />

            <ConfirmDialog
                isOpen={!!confirmConvert}
                onConfirm={() => confirmConvert && !isConverting && convertToInvoice(confirmConvert)}
                onCancel={() => setConfirmConvert(null)}
                title={lang === 'ar' ? 'تحويل إلى فاتورة؟' : 'Convert to invoice?'}
                message={confirmConvert
                    ? (lang === 'ar'
                        ? `سيتم إنشاء فاتورة بمبلغ ${confirmConvert.amount} ج.م من عرض السعر المعتمد ${confirmConvert.quotationNo}. لا يمكن فوترة عرض السعر مرتين.`
                        : `An invoice of ${confirmConvert.amount} EGP will be created from approved quotation ${confirmConvert.quotationNo}. The quotation cannot be invoiced twice.`)
                    : ''}
                confirmText={lang === 'ar' ? 'إنشاء الفاتورة' : 'Create Invoice'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
            />

            <ConfirmDialog 
                isOpen={confirmAction.isOpen}
                onConfirm={() => {
                    if (!confirmAction.id) return
                    if (confirmAction.action === 'delete') handleDeleteQuotation(confirmAction.id)
                    else if (confirmAction.action === 'status' && confirmAction.statusValue) handleStatusUpdate(confirmAction.id, confirmAction.statusValue)
                }}
                onCancel={() => setConfirmAction({ isOpen: false, id: null, action: null })}
                title={confirmAction.action === 'delete' ? (lang === 'ar' ? 'حذف عرض سعر؟' : 'Delete Quotation?') : (lang === 'ar' ? 'تحديث الحالة؟' : 'Update Status?')}
                message={lang === 'ar' ? "هل أنت متأكد أنك تريد المتابعة؟" : "Are you sure you want to proceed?"}
                confirmText={lang === 'ar' ? 'تأكيد' : 'Verify'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
                danger={confirmAction.action === 'delete'}
            />
        </div>
    )
}

export default function AdminQuotations() {
    return (
        <Suspense fallback={<div className="py-20 text-center"><Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto" /></div>}>
            <AdminQuotationsContent />
            <style jsx global>{`
                @media print {
                    body { background: white !important; color: black !important; }
                    .fixed { position: absolute !important; background: white !important; }
                    .backdrop-blur-xl, .bg-black/80 { display: none !important; }
                    .invoice-print-area {
                        background: white !important; color: black !important; padding: 1.5cm !important;
                        position: fixed !important; top: 0 !important; left: 0 !important;
                        width: 100% !important; height: 100% !important; z-index: 9999 !important;
                        overflow: visible !important;
                    }
                    .invoice-print-area * { color: black !important; border-color: #eee !important; }
                    .no-print, button { display: none !important; }
                }
            `}</style>
        </Suspense>
    )
}
