"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ShieldCheck, Search, Trash2, Loader2, X, Mail, Phone, Eye, CheckCircle2, XCircle, Clock } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import { Button } from "@/components/ui/actions/button"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { adminFetch, ensureArray, toastAdminError, parseJsonStringArray } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { statusLabel } from "@/lib/shared/admin-labels"

export default function AdminManagedIT() {
    const { lang } = useLanguage()
    const [requests, setRequests] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [activeRequest, setActiveRequest] = useState<any>(null)
    const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean, id: string | null }>({ isOpen: false, id: null })
    const [confirmStatus, setConfirmStatus] = useState<{ isOpen: boolean, id: string | null, status: string | null, company: string }>({ isOpen: false, id: null, status: null, company: '' })

    useEffect(() => {
        fetchRequests()
    }, [])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchRequests()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, search])

    const fetchRequests = async () => {
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (search.trim()) params.set("search", search.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/managed-it?${params.toString()}`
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

    const updateStatus = async (id: string, status: string) => {
        try {
            const result = await adminFetch("/api/admin/managed-it", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id, status })
            })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "فشل تحديث الحالة" : "Failed to update status")
                return
            }
            {
                toast.success(lang === 'ar' ? `تم تحديث حالة الطلب إلى ${status}` : `Request marked as ${status}`)
                fetchRequests()
                setConfirmStatus({ isOpen: false, id: null, status: null, company: '' })
                if (activeRequest?.id === id) {
                    if (status === 'ACCEPTED' || status === 'REJECTED') {
                        setActiveRequest(null)
                    } else {
                        setActiveRequest({ ...activeRequest, status })
                    }
                }
            }
        } catch (error) {
            toast.error(lang === 'ar' ? "فشل تحديث الحالة" : "Failed to update status")
        }
    }

    const handleDelete = async (id: string) => {
        try {
            const result = await adminFetch(`/api/admin/managed-it?id=${id}`, { method: "DELETE" })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "خطأ في الحذف" : "Error deleting")
                return
            }
            {
                toast.success(lang === 'ar' ? "تم الحذف" : "Deleted")
                fetchRequests()
                setConfirmDelete({ isOpen: false, id: null })
            }
        } catch (error) {
            toast.error(lang === 'ar' ? "خطأ في الحذف" : "Error deleting")
        }
    }

    // Search and pagination happen on the server (Phase 3).
    const filtered = requests

    const statusColors: Record<string, string> = {
        PENDING: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
        IN_REVIEW: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
        ACCEPTED: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
        REJECTED: 'bg-red-500/10 text-red-500 border-red-500/20',
    }

    const serviceLabels: Record<string, any> = {
        infra: { ar: "إدارة البنية التحتية", en: "Infrastructure Management" },
        cyber: { ar: "الأمن السيبراني", en: "Cybersecurity Support" },
        helpdesk: { ar: "دعم المستخدمين (Helpdesk)", en: "Employee Helpdesk" },
        cloud: { ar: "إدارة السحابة", en: "Cloud Management" },
        network: { ar: "إدارة الشبكات", en: "Network Administration" },
        devops: { ar: "صيانة الأنظمة والبرمجيات", en: "Software Maintenance" },
    }

    return (
        <div className="space-y-8 pb-32">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'عقود Managed IT' : 'Managed IT Contracts'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'مراجعة وتحديث طلبات الإدارة الفنية.' : 'Review and update managed IT requests.'}</p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="hidden sm:flex items-center gap-2 bg-card border border-border px-4 py-2 rounded-2xl">
                        <ShieldCheck className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{allCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'طلب' : 'requests'}</span>
                    </div>
                </div>
            </div>

            <div className="relative">
                <Search className="absolute top-4 start-5 w-5 h-5 text-muted-foreground" />
                <Input aria-label={lang === 'ar' ? 'ابحث بالشركة أو المستخدم...' : 'Search by company or user...'} variant="bare"
                    type="text"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                    placeholder={lang === 'ar' ? 'ابحث بالشركة أو المستخدم...' : 'Search by company or user...'}
                    className={`w-full bg-card border border-border rounded-2xl py-4 ${lang === 'ar' ? 'pr-14 pl-6' : 'pl-14 pr-6'} text-sm focus:border-[#0066FF] outline-none transition-all shadow-sm`}
                />
            </div>

            {isLoading ? (
                <div className="py-20 text-center"><Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto" /></div>
            ) : filtered.length === 0 ? (
                <div className="py-20 text-center bg-card rounded-4xl border border-border text-muted-foreground font-bold uppercase tracking-widest text-xs">
                    {lang === 'ar' ? 'لا يوجد طلبات' : 'Zero requests found'}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filtered.map((req, i) => (
                        <motion.div
                            key={req.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            className="p-8 rounded-[2.5rem] bg-card border border-border hover:border-[#0066FF]/50 transition-all group overflow-hidden relative shadow-none"
                        >
                            <div className="relative z-30">
                                <div className="flex justify-between items-start mb-6">
                                    <span className={`text-[10px] px-3 py-1 rounded-full font-black tracking-widest uppercase border ${statusColors[req.status]}`}>
                                        {statusLabel(req.status, lang)}
                                    </span>
                                <div className="text-end">
                                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mb-1">{lang === 'ar' ? 'الموديل' : 'Model'}</p>
                                    <p className="text-xs font-black text-foreground">{req.model}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 mb-8 relative z-10 transition-transform group-hover:translate-x-1">
                                <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center font-black text-xl text-foreground border border-border">
                                    {req.companyName?.[0]?.toUpperCase()}
                                </div>
                                <div>
                                    <h3 className="font-bold text-lg text-foreground">{req.companyName}</h3>
                                    <p className="text-xs text-muted-foreground flex items-center gap-1.5 uppercase font-bold tracking-tighter">
                                        <Clock className="w-3 h-3" />
                                        {lang === 'ar' ? 'بتاريخ' : 'On'} {new Date(req.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-8 relative z-20">
                                <div className="p-3 rounded-2xl bg-muted border border-border">
                                    <p className="text-[10px] text-muted-foreground font-black uppercase mb-1">{lang === 'ar' ? 'الأيام' : 'Days'}</p>
                                    <p className="text-xs font-bold text-foreground">{req.days}</p>
                                </div>
                                <div className="p-3 rounded-2xl bg-muted border border-border">
                                    <p className="text-[10px] text-muted-foreground font-black uppercase mb-1">{lang === 'ar' ? 'الساعات' : 'Hours'}</p>
                                    <p className="text-xs font-bold text-foreground">{req.hours}</p>
                                </div>
                            </div>

                            <div className="flex gap-2 relative z-20">
                                <Button 
                                    onClick={() => setActiveRequest(req)} 
                                    className="flex-1 bg-[#0066FF] hover:bg-[#0066FF]/90 text-white border-none rounded-2xl text-xs font-black h-12 shadow-lg shadow-[#0066FF]/20 flex items-center justify-center gap-2"
                                >
                                    <Eye className="w-4 h-4" />
                                    {lang === 'ar' ? 'عرض الاستمارة' : 'View Form'}
                                </Button>
                                <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare"
                                    onClick={() => setConfirmDelete({ isOpen: true, id: req.id })}
                                    className="p-3 bg-muted border border-border rounded-2xl text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-all"
                                >
                                    <Trash2 className="w-4 h-4" />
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
                {activeRequest && (
                    <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-6 backdrop-blur-xl bg-black/60">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="w-full max-w-2xl bg-card border border-border rounded-4xl shadow-none overflow-hidden"
                        >
                            <div className="p-8 border-b border-border flex items-center justify-between">
                                <div>
                                    <h2 className="text-2xl font-bold">{lang === 'ar' ? 'تفاصيل الطلب' : 'Request Detail'}</h2>
                                    <p className="text-xs text-muted-foreground mt-1 uppercase tracking-widest">{activeRequest.companyName}</p>
                                </div>
                                <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" onClick={() => setActiveRequest(null)} className="p-3 hover:bg-accent/50 rounded-2xl"><X className="w-7 h-7" /></Button>
                            </div>

                            <div className="p-8 space-y-8 max-h-[70vh] overflow-y-auto">
                                <div className="grid grid-cols-3 gap-4 border-b border-border pb-6">
                                    <div className="p-4 rounded-3xl bg-white/2 border border-border text-center">
                                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">{lang === 'ar' ? 'الموديل' : 'Model'}</span>
                                        <p className="text-lg font-black text-[#0066FF]">{activeRequest.model}</p>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-white/2 border border-border text-center">
                                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">{lang === 'ar' ? 'الأيام' : 'Days'}</span>
                                        <p className="text-base font-bold text-foreground">{activeRequest.days}</p>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-white/2 border border-border text-center">
                                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">{lang === 'ar' ? 'الساعات' : 'Hours'}</span>
                                        <p className="text-base font-bold text-foreground">{activeRequest.hours}</p>
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-4">
                                    <div className="p-4 rounded-3xl bg-white/2 border border-border">
                                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">{lang === 'ar' ? 'مسؤول التواصل' : 'Contact Person'}</span>
                                        <p className="text-sm font-bold">{activeRequest.contactName}</p>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-white/2 border border-border">
                                        <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest block mb-1">{lang === 'ar' ? 'مجال العمل' : 'Industry'}</span>
                                        <p className="text-sm font-bold">{activeRequest.industry || (lang === 'ar' ? 'غير محدد' : 'N/A')}</p>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-white/2 border border-border flex items-center gap-3">
                                        <Mail className="w-4 h-4 text-[#0066FF]" />
                                        <p className="text-sm font-bold">{activeRequest.email}</p>
                                    </div>
                                    <div className="p-4 rounded-3xl bg-white/2 border border-border flex items-center gap-3">
                                        <Phone className="w-4 h-4 text-[#0066FF]" />
                                        <p className="text-sm font-bold">{activeRequest.phone}</p>
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'الخدمات المختارة' : 'Selected Services'}</h4>
                                    <div className="flex flex-wrap gap-2">
                                        {parseJsonStringArray(activeRequest.services).map((s: string, idx: number) => (
                                            <span key={idx} className="px-4 py-2 rounded-xl bg-[#0066FF]/10 text-[#0066FF] border border-[#0066FF]/20 text-[10px] font-bold">
                                                {serviceLabels[s] ? (lang === 'ar' ? serviceLabels[s].ar : serviceLabels[s].en) : s}
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                {(activeRequest.status === 'PENDING' || activeRequest.status === 'IN_REVIEW') ? (
                                <div className="flex flex-wrap gap-4 pt-6 border-t border-border">
                                    {activeRequest.status === 'PENDING' && (
                                        <Button variant="bare"
                                            onClick={() => updateStatus(activeRequest.id, 'IN_REVIEW')}
                                            className="flex-1 min-w-36 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-500 hover:bg-blue-500 hover:text-foreground font-bold flex items-center justify-center gap-2"
                                        >
                                            <Eye className="w-5 h-5" />
                                            {lang === 'ar' ? 'بدء المراجعة' : 'Start Review'}
                                        </Button>
                                    )}
                                    <Button variant="bare"
                                        onClick={() => setConfirmStatus({ isOpen: true, id: activeRequest.id, status: 'ACCEPTED', company: activeRequest.companyName })}
                                        className="flex-1 min-w-36 h-14 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-foreground font-bold flex items-center justify-center gap-2"
                                    >
                                        <CheckCircle2 className="w-5 h-5" />
                                        {lang === 'ar' ? 'قبول الطلب' : 'Accept Request'}
                                    </Button>
                                    <Button variant="bare"
                                        onClick={() => setConfirmStatus({ isOpen: true, id: activeRequest.id, status: 'REJECTED', company: activeRequest.companyName })}
                                        className="flex-1 min-w-36 h-14 rounded-2xl bg-red-500 hover:bg-red-600 text-foreground font-bold flex items-center justify-center gap-2"
                                    >
                                        <XCircle className="w-5 h-5" />
                                        {lang === 'ar' ? 'رفض' : 'Reject'}
                                    </Button>
                                </div>
                                ) : (
                                <div className="pt-6 border-t border-border">
                                    <p className="text-sm text-muted-foreground text-center">
                                        {lang === 'ar'
                                            ? `هذا الطلب ${activeRequest.status === 'ACCEPTED' ? 'مقبول' : 'مرفوض'} ولا يمكن تغيير قراره.`
                                            : `This request is ${statusLabel(activeRequest.status, lang)} and its decision is final.`}
                                    </p>
                                </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <ConfirmDialog
                isOpen={confirmStatus.isOpen}
                onConfirm={() => confirmStatus.id && confirmStatus.status && updateStatus(confirmStatus.id, confirmStatus.status)}
                onCancel={() => setConfirmStatus({ isOpen: false, id: null, status: null, company: '' })}
                title={confirmStatus.status === 'ACCEPTED'
                    ? (lang === 'ar' ? 'قبول طلب العقد؟' : 'Accept contract request?')
                    : (lang === 'ar' ? 'رفض طلب العقد؟' : 'Reject contract request?')}
                message={confirmStatus.status === 'ACCEPTED'
                    ? (lang === 'ar'
                        ? `قبول طلب ${confirmStatus.company} التزام تعاقدي وسيتم إشعار العميل. هذا القرار نهائي.`
                        : `Accepting ${confirmStatus.company} is a contract commitment and the customer will be notified. This decision is final.`)
                    : (lang === 'ar'
                        ? `رفض طلب ${confirmStatus.company} نهائي وسيتم إشعار العميل.`
                        : `Rejecting ${confirmStatus.company} is final and the customer will be notified.`)}
                confirmText={confirmStatus.status === 'ACCEPTED'
                    ? (lang === 'ar' ? 'قبول' : 'Accept')
                    : (lang === 'ar' ? 'رفض' : 'Reject')}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
                danger={confirmStatus.status === 'REJECTED'}
            />

            <ConfirmDialog 
                isOpen={confirmDelete.isOpen}
                onConfirm={() => confirmDelete.id && handleDelete(confirmDelete.id)}
                onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
                title={lang === 'ar' ? 'حذف الطلب؟' : 'Delete Request?'}
                message={lang === 'ar' ? 'هل أنت متأكد من رغبتك في حذف هذا الطلب نهائياً؟' : 'Are you sure you want to permanently delete this request?'}
                confirmText={lang === 'ar' ? 'حذف' : 'Delete'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
            />
        </div>
    )
}
