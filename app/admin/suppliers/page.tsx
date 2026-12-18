"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Plus, Search, Edit, Trash2, Truck, X, Phone, Mail, MapPin, User, Briefcase } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Button } from "@/components/ui/actions/button"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { Textarea } from "@/components/ui/forms/textarea"

export default function SuppliersPage() {
    const { lang } = useLanguage()
    const [suppliers, setSuppliers] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingSupplier, setEditingSupplier] = useState<any>(null)
    const [searchTerm, setSearchTerm] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean, id: string | null }>({ isOpen: false, id: null })

    const [formData, setFormData] = useState({
        name: "",
        contact: "",
        email: "",
        phone: "",
        address: ""
    })

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchSuppliers()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, searchTerm])

    const fetchSuppliers = async () => {
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (searchTerm.trim()) params.set("search", searchTerm.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/suppliers?${params.toString()}`
            )
            if (!result.ok || !result.data) {
                setSuppliers([])
                setTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل القائمة" : "Failed to load the list")
                return
            }
            setSuppliers(ensureArray(result.data.items))
            setTotal(result.data.total ?? 0)
            setTotalPages(result.data.totalPages ?? 1)
            const summary = result.data.summary as { allCount?: number } | undefined
            setAllCount(summary?.allCount ?? result.data.total ?? 0)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        fetchSuppliers()
    }, [])

    useEffect(() => {
        if (editingSupplier) {
            setFormData({
                name: editingSupplier.name || "",
                contact: editingSupplier.contact || "",
                email: editingSupplier.email || "",
                phone: editingSupplier.phone || "",
                address: editingSupplier.address || ""
            })
        } else {
            setFormData({ name: "", contact: "", email: "", phone: "", address: "" })
        }
    }, [editingSupplier])

    const [isSaving, setIsSaving] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (isSaving) return
        setIsSaving(true)
        try {
            const method = editingSupplier ? "PUT" : "POST"
            const result = await adminFetch("/api/admin/suppliers", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(editingSupplier ? { id: editingSupplier.id, ...formData } : formData)
            })

            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "خطأ في حفظ المورد" : "Error saving supplier")
                return
            }
            {
                toast.success(editingSupplier ? (lang === 'ar' ? "تم تحديث المورد" : "Supplier updated") : (lang === 'ar' ? "تمت إضافة المورد" : "Supplier added"))
                setIsModalOpen(false)
                setEditingSupplier(null)
                fetchSuppliers()
            }
        } catch (error) {
            toast.error(lang === 'ar' ? "خطأ في حفظ المورد" : "Error saving supplier")
        } finally {
            setIsSaving(false)
        }
    }

    const handleDelete = async (id: string) => {
        try {
            const result = await adminFetch(`/api/admin/suppliers?id=${id}`, { method: "DELETE" })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "خطأ في الحذف" : "Error deleting")
                return
            }
            toast.success(lang === 'ar' ? "تم الحذف" : "Deleted")
            fetchSuppliers()
            setConfirmDelete({ isOpen: false, id: null })
        } catch (error) {
            toast.error(lang === 'ar' ? "خطأ في الحذف" : "Error deleting")
        }
    }

    // Search and pagination happen on the server (Phase 3).
    const filteredSuppliers = suppliers

    return (
        <div className="space-y-8 w-full">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'الموردين' : 'Suppliers Management'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'إدارة قائمة الموردين والشركات الموردة.' : 'Manage your list of suppliers and partners.'}</p>
                </div>
                <Button
                    onClick={() => { setEditingSupplier(null); setIsModalOpen(true); }}
                    className="bg-[#0066FF] hover:bg-blue-600 text-primary-foreground border-none rounded-2xl h-12 px-6 flex items-center gap-2 group font-black shadow-lg shadow-blue-500/20 transition-all font-inter"
                >
                    <Plus className="w-5 h-5 text-primary-foreground transition-transform group-hover:rotate-90" />
                    {lang === 'ar' ? 'إضافة مورد' : 'Add Supplier'}
                </Button>
            </div>

            {/* Stats Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-3xl bg-secondary border border-border flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-blue-600/10 flex items-center justify-center border border-blue-600/20">
                        <Truck className="w-6 h-6 text-blue-500" />
                    </div>
                    <div>
                        <p className="text-2xl font-black">{allCount}</p>
                        <p className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'إجمالي الموردين' : 'Total Suppliers'}</p>
                    </div>
                </div>
            </div>

            {/* Table/List */}
            <div className="bg-secondary border border-border rounded-3xl overflow-hidden shadow-none w-full">
                <div className="p-6 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4 bg-muted/30">
                    <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input aria-label={lang === 'ar' ? "ابحث عن مورد..." : "Search suppliers..."} variant="bare"
                            type="text"
                            placeholder={lang === 'ar' ? "ابحث عن مورد..." : "Search suppliers..."}
                            value={searchTerm}
                            onChange={(e) => { setSearchTerm(e.target.value); setPage(1) }}
                            className="w-full bg-card border-border py-3 pl-12 pr-4 text-sm focus:border-blue-600 outline-none transition-all"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-start">
                        <thead>
                            <tr className="border-b border-border bg-card/50">
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'المورد' : 'Supplier'}</th>
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'بيانات التواصل' : 'Contact Info'}</th>
                                <th className="px-6 py-4 text-start text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'العنوان' : 'Address'}</th>
                                <th className="px-6 py-4 text-end text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {isLoading ? (
                                Array(5).fill(0).map((_, i) => (
                                    <tr key={i} className="animate-pulse">
                                        <td colSpan={4} className="px-6 py-8 h-16 bg-white/5" />
                                    </tr>
                                ))
                            ) : filteredSuppliers.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="px-6 py-20 text-center text-muted-foreground italic">
                                        {lang === 'ar' ? 'لا يوجد موردين بهذا الاسم' : 'No suppliers found'}
                                    </td>
                                </tr>
                            ) : (
                                filteredSuppliers.map((s) => (
                                    <tr key={s.id} className="hover:bg-accent/50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-xl bg-popover border border-border flex items-center justify-center font-bold text-blue-500 capitalize">
                                                    {s.name[0]}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-foreground text-sm">{s.name}</p>
                                                    <p className="text-[10px] text-muted-foreground">{s.contact || (lang === 'ar' ? 'مسؤول غير محدد' : 'No contact person')}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="space-y-1">
                                                {s.phone && (
                                                    <p className="text-xs text-muted-foreground/70 flex items-center gap-2">
                                                        <Phone className="w-3 h-3 text-muted-foreground/60" /> {s.phone}
                                                    </p>
                                                )}
                                                {s.email && (
                                                    <p className="text-xs text-muted-foreground/70 flex items-center gap-2">
                                                        <Mail className="w-3 h-3 text-muted-foreground/60" /> {s.email}
                                                    </p>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="text-xs text-muted-foreground max-w-[200px] truncate flex items-center gap-2">
                                                <MapPin className="w-3 h-3" /> {s.address || (lang === 'ar' ? 'غير مسجل' : 'N/A')}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <div className="flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                                <Button aria-label={lang === 'ar' ? "تعديل" : "Edit"} variant="bare"
                                                    onClick={() => { setEditingSupplier(s); setIsModalOpen(true); }}
                                                    className="p-2 rounded-xl bg-popover border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                                                >
                                                    <Edit className="w-4 h-4" />
                                                </Button>
                                                <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare"
                                                    onClick={() => setConfirmDelete({ isOpen: true, id: s.id })}
                                                    className="p-2 rounded-xl bg-popover border border-border text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-all"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add/Edit Modal */}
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
                            className="w-full max-w-xl bg-popover border border-border rounded-4xl shadow-none overflow-hidden"
                        >
                            <form onSubmit={handleSubmit} className="p-8 space-y-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-2xl font-black">{editingSupplier ? (lang === 'ar' ? 'تعديل مورد' : 'Edit Supplier') : (lang === 'ar' ? 'إضافة مورد جديد' : 'Add New Supplier')}</h2>
                                    <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" type="button" onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-accent/50 rounded-xl transition-all">
                                        <X className="w-6 h-6" />
                                    </Button>
                                </div>

                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <Label variant="bare" htmlFor="suppliers-field-1" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                            <Briefcase className="w-3 h-3" /> {lang === 'ar' ? 'اسم الشركة / المورد' : 'Supplier Name'}
                                        </Label>
                                        <Input variant="bare" id="suppliers-field-1"
                                            required
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm"
                                            placeholder={lang === 'ar' ? "مثال: شركة النصر للاستيراد" : "e.g., Al-Nasr Trading"}
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="suppliers-field-2" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                <User className="w-3 h-3" /> {lang === 'ar' ? 'اسم المسؤول' : 'Contact Person'}
                                            </Label>
                                            <Input variant="bare" id="suppliers-field-2"
                                                value={formData.contact}
                                                onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                                                className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="suppliers-field-3" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                <Phone className="w-3 h-3" /> {lang === 'ar' ? 'رقم الهاتف' : 'Phone'}
                                            </Label>
                                            <Input variant="bare" id="suppliers-field-3"
                                                value={formData.phone}
                                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label variant="bare" htmlFor="suppliers-field-4" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                            <Mail className="w-3 h-3" /> {lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                                        </Label>
                                        <Input variant="bare" id="suppliers-field-4"
                                            type="email"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label variant="bare" htmlFor="suppliers-field-5" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                            <MapPin className="w-3 h-3" /> {lang === 'ar' ? 'العنوان' : 'Address'}
                                        </Label>
                                        <Textarea variant="bare" id="suppliers-field-5"
                                            value={formData.address}
                                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                            rows={2}
                                            className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-blue-600 outline-none transition-all text-sm resize-none"
                                        />
                                    </div>
                                </div>

                                <div className="flex gap-4 pt-4">
                                    <Button
                                        type="submit" disabled={isSaving}
                                        className="flex-1 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl h-14 font-black"
                                    >
                                        {lang === 'ar' ? 'حفظ البيانات' : 'Save Supplier'}
                                    </Button>
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setIsModalOpen(false)}
                                        className="px-8 rounded-2xl bg-secondary text-muted-foreground/70 hover:text-white transition-all font-bold"
                                    >
                                        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                    </Button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Confirm Delete */}
            <ConfirmDialog
                isOpen={confirmDelete.isOpen}
                title={lang === 'ar' ? 'حذف هذا المورد؟' : 'Delete this supplier?'}
                message={lang === 'ar' ? 'سيتم حذف المورد نهائياً من النظام. هل أنت متأكد؟' : 'This will permanently remove the supplier. Are you sure?'}
                confirmText={lang === 'ar' ? 'نعم، احذف' : 'Yes, Delete'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
                onConfirm={() => confirmDelete.id && handleDelete(confirmDelete.id)}
                onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
            />
        </div>
    )
}
