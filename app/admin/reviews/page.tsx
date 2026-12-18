"use client"

import { useState, useEffect } from "react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Card, CardContent } from "@/components/ui/data-display/card"
import { ExternalLink, Star, Trash2, CheckCircle, EyeOff, MessageSquare, RotateCcw, ShieldAlert, XCircle, User } from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/navigation/tabs"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { Button } from "@/components/ui/actions/button"
import { statusLabel } from "@/lib/shared/admin-labels"

type ReviewStatus = "APPROVED" | "HIDDEN" | "TRASHED"

export default function AdminReviews() {
    const { lang } = useLanguage()
    const [reviews, setReviews] = useState<any[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [replyText, setReplyText] = useState<{ [key: string]: string }>({})
    const [activeTab, setActiveTab] = useState<string>("active")
    const [search, setSearch] = useState("")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)
    const [countsByStatus, setCountsByStatus] = useState<Record<string, number>>({})
    const [editingReplyIds, setEditingReplyIds] = useState<Set<string>>(new Set())
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        confirmText: string;
        cancelText: string;
        onConfirm: () => void;
        danger?: boolean;
        icon?: React.ReactNode;
    }>({
        isOpen: false,
        title: "",
        message: "",
        confirmText: "",
        cancelText: "",
        onConfirm: () => {}
    })

    const fetchReviews = async () => {
        try {
            setIsLoading(true)
            const statusByTab: Record<string, string> = {
                active: "APPROVED",
                pending: "PENDING",
                hidden: "HIDDEN",
                trash: "TRASHED",
            }
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
                status: statusByTab[activeTab] ?? "APPROVED",
            })
            if (search.trim()) params.set("search", search.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/reviews?${params.toString()}`
            )
            if (!result.ok || !result.data) {
                setReviews([])
                setTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === 'ar' ? 'فشل تحميل التقييمات' : 'Failed to load reviews')
                return
            }
            setReviews(ensureArray(result.data.items))
            setTotal(result.data.total ?? 0)
            setTotalPages(result.data.totalPages ?? 1)
            const summary = result.data.summary as
                | { countsByStatus?: Record<string, number>; allCount?: number }
                | undefined
            setCountsByStatus(summary?.countsByStatus ?? {})
            setAllCount(summary?.allCount ?? result.data.total ?? 0)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchReviews()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, search, activeTab])

    const handleUpdateStatus = async (id: string, status: ReviewStatus): Promise<boolean> => {
        try {
            const result = await adminFetch(`/api/admin/reviews/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status })
            })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? 'فشل تحديث حالة التقييم' : 'Failed to update review status')
                return false
            }
            {
                fetchReviews()
                
                let message = ""
                if (status === "APPROVED") message = lang === 'ar' ? 'تمت الموافقة على التقييم' : 'Review approved'
                if (status === "HIDDEN") message = lang === 'ar' ? 'تم إخفاء التقييم' : 'Review hidden'
                if (status === "TRASHED") message = lang === 'ar' ? 'تم نقل التقييم إلى السلة' : 'Review moved to trash'
                
                toast.success(message)
                return true
            }
        } catch (error) {
            toast.error(lang === 'ar' ? 'حدث خطأ ما' : 'Something went wrong')
            return false
        }
    }

    const handleDeletePermanently = async (id: string) => {
        setConfirmModal({
            isOpen: true,
            title: lang === 'ar' ? 'حذف نهائي؟' : 'Hard Delete?',
            message: lang === 'ar' ? 'هل أنت متأكد من حذف هذا التقييم نهائياً من قاعدة البيانات؟ لا يمكن التراجع!' : 'Are you sure you want to delete this permanently? This cannot be undone!',
            confirmText: lang === 'ar' ? 'حذف' : 'Delete',
            cancelText: lang === 'ar' ? 'تراجع' : 'Cancel',
            danger: true,
            icon: <Trash2 className="w-8 h-8 text-red-500" />,
            onConfirm: async () => {
                try {
                    const result = await adminFetch(`/api/admin/reviews/${id}`, { method: "DELETE" })
                    if (!result.ok) {
                        toastAdminError(result.error, lang === 'ar' ? 'فشل الحذف' : 'Failed to delete')
                        return
                    }
                    setReviews(prev => prev.filter(r => r.id !== id))
                    toast.success(lang === 'ar' ? 'تم الحذف نهائياً' : 'Deleted permanently')
                    setConfirmModal(prev => ({ ...prev, isOpen: false }))
                } catch (error) {
                    toast.error(lang === 'ar' ? 'فشل الحذف' : 'Failed to delete')
                }
            }
        })
    }

    const confirmStatusUpdate = (id: string, status: ReviewStatus) => {
        let title = ""
        let message = ""
        let confirmText = ""
        let icon: React.ReactNode = null
        let danger = false

        if (status === 'HIDDEN') {
            title = lang === 'ar' ? 'إخفاء التقييم؟' : 'Hide Review?'
            message = lang === 'ar' ? 'هل تريد إخفاء هذا التقييم عن العملاء؟' : 'Do you want to hide this review from customers?'
            confirmText = lang === 'ar' ? 'إخفاء' : 'Hide'
            icon = <EyeOff className="w-8 h-8 text-yellow-500" />
            danger = false
        } else if (status === 'TRASHED') {
            title = lang === 'ar' ? 'نقل للسلة؟' : 'Move to Trash?'
            message = lang === 'ar' ? 'سيتم نقل التقييم إلى سلة المهملات.' : 'Review will be moved to the trash section.'
            confirmText = lang === 'ar' ? 'نقل' : 'Move'
            icon = <Trash2 className="w-8 h-8 text-red-500" />
            danger = true
        } else if (status === 'APPROVED') {
            title = lang === 'ar' ? 'استعادة التقييم؟' : 'Restore Review?'
            message = lang === 'ar' ? 'هل تريد إعادة هذا التقييم إلى القسم النشط؟' : 'Do you want to restore this review to the active section?'
            confirmText = lang === 'ar' ? 'استعادة' : 'Restore'
            icon = <RotateCcw className="w-8 h-8 text-blue-500" />
            danger = false
        }

        setConfirmModal({
            isOpen: true,
            title,
            message,
            confirmText,
            cancelText: lang === 'ar' ? 'إلغاء' : 'Cancel',
            danger,
            icon,
            onConfirm: async () => {
                const done = await handleUpdateStatus(id, status)
                if (done) {
                    setConfirmModal(prev => ({ ...prev, isOpen: false }))
                }
            }
        })
    }

    const handleReply = async (id: string) => {
        const text = replyText[id]
        if (!text?.trim()) return

        try {
            const result = await adminFetch<any>(`/api/admin/reviews/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ reply: text })
            })
            if (!result.ok || !result.data) {
                toastAdminError(result.error, lang === 'ar' ? 'فشل حفظ الرد' : 'Failed to save reply')
                return
            }
            {
                const updatedReview = result.data
                setReviews(prev => prev.map(r => r.id === id ? { 
                    ...r, 
                    reply: updatedReview.reply,
                    messages: updatedReview.messages 
                } : r))
                setReplyText(prev => ({ ...prev, [id]: "" }))
                setEditingReplyIds(prev => {
                    const next = new Set(prev)
                    next.delete(id)
                    return next
                })
                toast.success(lang === 'ar' ? 'تم حفظ الرد بنجاح' : 'Reply saved successfully')
            }
        } catch (error) {
            toast.error(lang === 'ar' ? 'فشل حفظ الرد' : 'Failed to save reply')
        }
    }

    const handleDeleteMessage = async (messageId: string, reviewId: string) => {
        setConfirmModal({
            isOpen: true,
            title: lang === 'ar' ? 'حذف الرسالة؟' : 'Delete message?',
            message: lang === 'ar' ? 'هل أنت متأكد من حذف هذه الرسالة من المحادثة؟' : 'Are you sure you want to delete this message from conversation?',
            confirmText: lang === 'ar' ? 'حذف' : 'Delete',
            cancelText: lang === 'ar' ? 'إلغاء' : 'Cancel',
            danger: true,
            icon: <Trash2 className="w-8 h-8 text-red-500" />,
            onConfirm: async () => {
                try {
                    const result = await adminFetch(`/api/admin/reviews/messages/${messageId}`, { method: "DELETE" })
                    if (!result.ok) {
                        toastAdminError(result.error, lang === 'ar' ? 'فشل حذف الرسالة' : 'Failed to delete message')
                        return
                    }
                    setReviews(prev => prev.map(r => r.id === reviewId ? {
                        ...r,
                        messages: ensureArray<any>(r.messages).filter((m: any) => m.id !== messageId)
                    } : r))
                    toast.success(lang === 'ar' ? 'تم حذف الرسالة' : 'Message deleted')
                    setConfirmModal(prev => ({ ...prev, isOpen: false }))
                } catch (error) {
                    toast.error(lang === 'ar' ? 'فشل حذف الرسالة' : 'Failed to delete message')
                }
            }
        })
    }

    // Tab filter, search, and pagination happen on the server (Phase 3);
    // the loaded page already belongs to the active tab.
    const filteredReviews = (_status: string) => reviews

    if (isLoading) {
        return (
            <div className="flex items-center justify-center p-20 min-h-[400px]">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                    <p className="text-muted-foreground font-medium">{lang === 'ar' ? 'جاري التحميل...' : 'Fetching reviews...'}</p>
                </div>
            </div>
        )
    }

    return (
        <div className="w-full space-y-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 py-4">
                <div>
                    <h1 className="text-3xl font-bold mb-2">
                        {lang === 'ar' ? 'إدارة التقييمات' : 'Reviews Management'}
                    </h1>
                    <p className="text-muted-foreground">
                        {lang === 'ar' ? 'تحكم في ما يكتبه العملاء بضغطة واحدة' : 'Monitor and moderate customer feedback in real-time.'}
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-border px-4 py-2 rounded-2xl">
                        <Star className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{allCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'تقييم' : 'reviews'}</span>
                    </div>
                </div>
            </div>

            <Input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                placeholder={lang === 'ar' ? 'ابحث في التقييمات أو العميل أو المنتج...' : 'Search reviews, customer, or product...'}
                className="w-full sm:w-80 rounded-2xl"
                aria-label={lang === 'ar' ? 'بحث في التقييمات' : 'Search reviews'}
            />

            <Tabs defaultValue="active" onValueChange={(value) => { setActiveTab(value); setPage(1) }} className="w-full">
                <TabsList className="bg-muted border border-border p-1 rounded-2xl h-auto w-full flex flex-wrap gap-2">
                    <TabsTrigger value="active" className="px-6 py-2.5 rounded-xl data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all text-xs font-black">
                        {lang === 'ar' ? 'النشطة' : 'Active'}
                        <span className="ms-2 bg-background/10 px-2 py-0.5 rounded-full text-[10px]">{countsByStatus['APPROVED'] ?? 0}</span>
                    </TabsTrigger>
                    <TabsTrigger value="pending" className="px-6 py-2.5 rounded-xl data-[state=active]:bg-purple-500 data-[state=active]:text-white transition-all text-xs font-black">
                        {lang === 'ar' ? 'المعلقة' : 'Pending'}
                        <span className="ms-2 bg-background/10 px-2 py-0.5 rounded-full text-[10px]">{countsByStatus['PENDING'] ?? 0}</span>
                    </TabsTrigger>
                    <TabsTrigger value="hidden" className="px-6 py-2.5 rounded-xl data-[state=active]:bg-yellow-500 data-[state=active]:text-black transition-all text-xs font-black">
                        {lang === 'ar' ? 'المخفية' : 'Hidden'}
                        <span className="ms-2 bg-black/20 px-2 py-0.5 rounded-full text-[10px]">{countsByStatus['HIDDEN'] ?? 0}</span>
                    </TabsTrigger>
                    <TabsTrigger value="trash" className="px-6 py-2.5 rounded-xl data-[state=active]:bg-red-500 data-[state=active]:text-white transition-all text-xs font-black">
                        {lang === 'ar' ? 'السلة' : 'Trash'}
                        <span className="ms-2 bg-background/10 px-2 py-0.5 rounded-full text-[10px]">{countsByStatus['TRASHED'] ?? 0}</span>
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="active">
                    <ReviewList 
                        list={filteredReviews("active")} 
                        lang={lang} 
                        replyText={replyText} 
                        setReplyText={setReplyText} 
                        handleReply={handleReply} 
                        confirmStatusUpdate={confirmStatusUpdate} 
                        handleDeletePermanently={handleDeletePermanently}
                        editingReplyIds={editingReplyIds}
                        setEditingReplyIds={setEditingReplyIds}
                        handleDeleteMessage={handleDeleteMessage}
                    />
                </TabsContent>
                <TabsContent value="pending">
                    <ReviewList 
                        list={filteredReviews("pending")} 
                        lang={lang} 
                        replyText={replyText} 
                        setReplyText={setReplyText} 
                        handleReply={handleReply} 
                        confirmStatusUpdate={confirmStatusUpdate} 
                        handleDeletePermanently={handleDeletePermanently}
                        editingReplyIds={editingReplyIds}
                        setEditingReplyIds={setEditingReplyIds}
                        handleDeleteMessage={handleDeleteMessage}
                    />
                </TabsContent>
                <TabsContent value="hidden">
                    <ReviewList 
                        list={filteredReviews("hidden")} 
                        lang={lang} 
                        replyText={replyText} 
                        setReplyText={setReplyText} 
                        handleReply={handleReply} 
                        confirmStatusUpdate={confirmStatusUpdate} 
                        handleDeletePermanently={handleDeletePermanently}
                        editingReplyIds={editingReplyIds}
                        setEditingReplyIds={setEditingReplyIds}
                        handleDeleteMessage={handleDeleteMessage}
                    />
                </TabsContent>
                <TabsContent value="trash">
                    <ReviewList 
                        list={filteredReviews("trash")} 
                        lang={lang} 
                        replyText={replyText} 
                        setReplyText={setReplyText} 
                        handleReply={handleReply} 
                        confirmStatusUpdate={confirmStatusUpdate} 
                        handleDeletePermanently={handleDeletePermanently}
                        editingReplyIds={editingReplyIds}
                        setEditingReplyIds={setEditingReplyIds}
                        handleDeleteMessage={handleDeleteMessage}
                    />
                </TabsContent>
            </Tabs>

            <AdminPagination
                page={page}
                totalPages={totalPages}
                total={total}
                lang={lang}
                onPageChange={setPage}
            />

            <ConfirmDialog 
                isOpen={confirmModal.isOpen}
                title={confirmModal.title}
                message={confirmModal.message}
                confirmText={confirmModal.confirmText}
                cancelText={confirmModal.cancelText}
                danger={confirmModal.danger}
                icon={confirmModal.icon}
                onConfirm={confirmModal.onConfirm}
                onCancel={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
            />
        </div>
    )
}

function ReviewList({ 
    list, 
    lang, 
    replyText, 
    setReplyText, 
    handleReply, 
    confirmStatusUpdate, 
    handleDeletePermanently,
    editingReplyIds,
    setEditingReplyIds,
    handleDeleteMessage
}: { 
    list: any[], 
    lang: string, 
    replyText: { [key: string]: string }, 
    setReplyText: React.Dispatch<React.SetStateAction<{ [key: string]: string }>>, 
    handleReply: (id: string) => void, 
    confirmStatusUpdate: (id: string, status: ReviewStatus) => void, 
    handleDeletePermanently: (id: string) => void,
    editingReplyIds: Set<string>,
    setEditingReplyIds: React.Dispatch<React.SetStateAction<Set<string>>>,
    handleDeleteMessage: (messageId: string, reviewId: string) => void
}) {
    return (
        <div className="grid gap-4 mt-6">
            {list.length === 0 ? (
                <div className="text-center py-20 bg-muted/20 rounded-3xl border border-border space-y-4">
                    <ShieldAlert className="w-12 h-12 text-muted-foreground mx-auto" />
                    <p className="text-muted-foreground text-sm">{lang === 'ar' ? 'لا توجد تقييمات في هذا القسم' : 'No reviews found in this section'}</p>
                </div>
            ) : (
                list.map(review => (
                    <Card key={review.id} className="bg-card border-border hover:border-primary/20 transition-all overflow-hidden group shadow-none">
                        <CardContent className="p-6">
                            <div className="flex flex-col md:flex-row gap-6">
                                <div className="flex-1">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-linear-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-sm">
                                                {review.user?.name?.[0] || 'U'}
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-foreground">{review.user?.name}</h3>
                                                <span className="text-[10px] text-muted-foreground">{review.user?.email}</span>
                                            </div>
                                        </div>
                                        <div className="text-[10px] font-mono text-muted-foreground bg-muted px-3 py-1 rounded-full border border-border">
                                            {format(new Date(review.createdAt), 'dd/MM/yyyy')}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3 mb-4 mt-3">
                                        <Link href={`/store/${review.productId}`} target="_blank" className="text-xs text-[#0066FF] hover:underline flex items-center gap-1 font-bold group/link">
                                            {lang === 'ar' ? (review.product?.nameAr || review.product?.name) : review.product?.name}
                                            <ExternalLink className="w-3 h-3 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5 transition-transform" />
                                        </Link>
                                        <div className="flex bg-muted px-2 py-1 rounded-lg gap-0.5">
                                            {[1, 2, 3, 4, 5].map(star => (
                                                <Star key={star} className={`w-3 h-3 ${star <= review.rating ? 'fill-yellow-500 text-yellow-500' : 'text-foreground/50'}`} />
                                            ))}
                                        </div>
                                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-tighter ${
                                            review.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-500' : 
                                            review.status === 'HIDDEN' ? 'bg-yellow-500/10 text-yellow-500' : 
                                            'bg-red-500/10 text-red-500'
                                        }`}>
                                            {statusLabel(review.status, lang)}
                                        </span>
                                    </div>

                                    <div className="relative mt-3">
                                        <p className="text-foreground bg-muted/40 p-4 rounded-2xl text-[13px] leading-relaxed border border-border">
                                            "{review.comment}"
                                        </p>
                                    </div>

                                    <div className="mt-4 border-r-2 md:border-r-0 md:border-l-2 border-[#0066FF]/20 pr-4 md:pr-0 md:pl-4 transition-all space-y-4">
                                        {/* Threaded View for Admin */}
                                        {review.messages && review.messages.length > 0 && (
                                            <div className="space-y-3 bg-muted/20 p-4 rounded-2xl border border-border">
                                                <div className="flex items-center gap-2 mb-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                                    <MessageSquare className="w-3 h-3" />
                                                    {lang === 'ar' ? 'سجل المحادثة' : 'Conversation History'}
                                                </div>
                                                {review.messages.map((msg: any) => (
                                                    <div 
                                                        key={msg.id} 
                                                        className="w-full relative group/msg"
                                                    >
                                                            <div className={`w-full p-4 rounded-xl text-[13px] border relative ${
                                                                msg.role === 'ADMIN' 
                                                                    ? 'bg-[#0066FF]/5 text-[#0066FF] border-[#0066FF]/20' 
                                                                    : 'bg-emerald-500/5 text-emerald-500 border-emerald-500/20'
                                                            }`}>
                                                                <div className="flex items-center justify-between mb-2">
                                                                    <div className="flex items-center gap-2">
                                                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center ${msg.role === 'ADMIN' ? 'bg-[#0066FF]' : 'bg-emerald-500'}`}>
                                                                            {msg.role === 'ADMIN' ? <Star className="w-2.5 h-2.5 fill-white text-white" /> : <User className="w-2.5 h-2.5 text-white" />}
                                                                        </div>
                                                                        <span className="font-bold text-[10px] uppercase tracking-widest">
                                                                            {msg.role === 'ADMIN' ? (lang === 'ar' ? 'الإدارة' : 'Admin') : (lang === 'ar' ? 'العميل' : 'Customer')}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex items-center gap-3">
                                                                        {/* Tooltips or actions on hover */}
                                                                        <div className="flex gap-1 opacity-100 md:opacity-0 md:group-hover/msg:opacity-100 focus-within:opacity-100 transition-opacity">
                                                                            {msg.role === 'ADMIN' && (
                                                                            <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare"
                                                                                onClick={() => handleDeleteMessage(msg.id, review.id)}
                                                                                className="p-1 hover:bg-accent rounded-lg text-muted-foreground hover:text-red-500"
                                                                            >
                                                                                <Trash2 className="w-3 h-3" />
                                                                            </Button>
                                                                            )}
                                                                        </div>
                                                                        <div className="text-[10px] opacity-40 font-mono">
                                                                            {format(new Date(msg.createdAt), 'dd/MM/yyyy HH:mm')}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <p className="font-medium">"{msg.content}"</p>
                                                            </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {/* Reply input: approve, hide, or reply. Customer text is never edited. */}
                                        {(review.status === 'APPROVED' || review.status === 'PENDING') && !editingReplyIds.has(review.id) && (
                                            <div className="flex gap-2 bg-muted/40 p-2 rounded-2xl border border-border">
                                                <Input aria-label={lang === 'ar' ? "أضف رداً جديداً هنا..." : "Add a new reply to discussion..."} variant="bare" 
                                                    type="text" 
                                                    placeholder={lang === 'ar' ? "أضف رداً جديداً هنا..." : "Add a new reply to discussion..."}
                                                    className="flex-1 bg-transparent px-3 py-2 text-xs text-foreground focus:outline-none"
                                                    value={replyText[review.id] || ''}
                                                    onChange={(e) => setReplyText(prev => ({ ...prev, [review.id]: e.target.value }))}
                                                    onKeyDown={(e) => e.key === 'Enter' && handleReply(review.id)}
                                                />
                                                <Button variant="bare" 
                                                    onClick={() => handleReply(review.id)}
                                                    className="nexit-primary nexit-primary-sm"
                                                >
                                                    {lang === 'ar' ? 'إرسال' : 'Send'}
                                                </Button>
                                            </div>
                                        )}

                                        {/* Legacy/Edit Mode Toggle */}
                                        {review.reply && !editingReplyIds.has(review.id) ? (
                                            <div className="hidden"> {/* Hidden because we use threaded view now, but keep logic if needed */}
                                                <Button variant="bare" 
                                                    onClick={() => {
                                                        setReplyText(prev => ({ ...prev, [review.id]: review.reply }))
                                                        setEditingReplyIds(prev => new Set(prev).add(review.id))
                                                    }}
                                                >
                                                    Edit
                                                </Button>
                                            </div>
                                        ) : editingReplyIds.has(review.id) && (
                                            /* This part handles editing an existing admin reply if we want to keep that feature */
                                            <div className="flex gap-2 bg-muted/40 p-2 rounded-2xl border border-[#0066FF]/30">
                                                <Input variant="bare" aria-label={lang === 'ar' ? "تعديل الرد" : "Edit reply"}
                                                    type="text" 
                                                    className="flex-1 bg-transparent px-3 py-2 text-xs text-foreground focus:outline-none"
                                                    value={replyText[review.id] || ''}
                                                    onChange={(e) => setReplyText(prev => ({ ...prev, [review.id]: e.target.value }))}
                                                />
                                                <div className="flex gap-1">
                                                    <Button variant="bare" 
                                                        onClick={() => handleReply(review.id)}
                                                        className="px-4 bg-emerald-500 text-primary-foreground rounded-xl text-[10px] font-black"
                                                    >
                                                        {lang === 'ar' ? 'حفظ' : 'Save'}
                                                    </Button>
                                                    <Button variant="bare" 
                                                        onClick={() => setEditingReplyIds(prev => {
                                                            const next = new Set(prev)
                                                            next.delete(review.id)
                                                            return next
                                                        })}
                                                        className="px-4 bg-muted text-primary-foreground rounded-xl text-[10px] font-black"
                                                    >
                                                        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                                    </Button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Sidebar Actions */}
                                <div className="flex flex-row md:flex-col gap-2 shrink-0 md:border-l border-border/10 pt-4 md:pt-0 md:pl-6 justify-center">
                                    {review.status === 'PENDING' ? (
                                        <div className="flex flex-row md:flex-col gap-2 w-full">
                                            <Button variant="bare" 
                                                onClick={() => confirmStatusUpdate(review.id, 'APPROVED')}
                                                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-2xl text-[11px] font-black transition-all"
                                            >
                                                <CheckCircle className="w-4 h-4" />
                                                {lang === 'ar' ? 'قبول' : 'Approve'}
                                            </Button>
                                            <Button variant="bare" 
                                                onClick={() => confirmStatusUpdate(review.id, 'TRASHED')}
                                                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-2xl text-[11px] font-black transition-all"
                                            >
                                                <XCircle className="w-4 h-4" />
                                                {lang === 'ar' ? 'رفض' : 'Reject'}
                                            </Button>
                                        </div>
                                    ) : review.status === 'APPROVED' ? (
                                        <Button variant="bare" 
                                            onClick={() => confirmStatusUpdate(review.id, 'HIDDEN')}
                                            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-background border border-border text-yellow-500 hover:bg-yellow-500 hover:text-primary-foreground rounded-2xl text-[11px] font-black transition-all group/btn"
                                            title={lang === 'ar' ? 'إخفاء عن العامة' : 'Hide from public'}
                                        >
                                            <EyeOff className="w-4 h-4" />
                                            {lang === 'ar' ? 'إخفاء' : 'Hide'}
                                        </Button>
                                    ) : (
                                        <Button variant="bare" 
                                            onClick={() => confirmStatusUpdate(review.id, 'APPROVED')}
                                            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-background border border-border text-emerald-500 hover:bg-emerald-500 hover:text-primary-foreground rounded-2xl text-[11px] font-black transition-all"
                                        >
                                            <CheckCircle className="w-4 h-4" />
                                            {lang === 'ar' ? 'موافقة' : 'Approve'}
                                        </Button>
                                    )}

                                    {review.status !== 'TRASHED' && review.status !== 'PENDING' && (
                                        <Button variant="bare" 
                                            onClick={() => confirmStatusUpdate(review.id, 'TRASHED')}
                                            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-3 bg-background border border-border text-red-400 hover:bg-red-500 hover:text-primary-foreground rounded-2xl text-[11px] font-black transition-all"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                            {lang === 'ar' ? 'سلة المهملات' : 'Trash'}
                                        </Button>
                                    )}
                                    
                                    {review.status === 'TRASHED' && (
                                        <div className="flex flex-row md:flex-col gap-2 w-full">
                                            <Button variant="bare" 
                                                onClick={() => confirmStatusUpdate(review.id, 'APPROVED')}
                                                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-background border border-border text-blue-400 hover:bg-blue-500 hover:text-primary-foreground rounded-2xl text-[11px] font-black transition-all"
                                            >
                                                <RotateCcw className="w-4 h-4" />
                                                {lang === 'ar' ? 'استعادة' : 'Restore'}
                                            </Button>
                                            <Button variant="bare" 
                                                onClick={() => handleDeletePermanently(review.id)}
                                                className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-2xl text-[11px] font-black transition-all"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                {lang === 'ar' ? 'حذف نهائي' : 'Hard Delete'}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))
            )}
        </div>
    )
}
