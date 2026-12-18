"use client"

import { useState, useEffect } from "react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Star, Send, User, MessageCircle } from "lucide-react"
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { readPublicError } from "@/lib/shared/public-form-error"
import { Input } from "@/components/ui/forms/input"
import { Textarea } from "@/components/ui/forms/textarea"

export default function ReviewsSection({
    productId,
    embedded,
}: {
    productId: string
    /** When true, omit large top margin (e.g. inside product page tabs). */
    embedded?: boolean
}) {
    const { lang, t } = useLanguage()
    const { data: session } = useSession()
    const [reviews, setReviews] = useState<any[]>([])
    const [rating, setRating] = useState(5)
    const [hoverRating, setHoverRating] = useState(0)
    const [comment, setComment] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isLoading, setIsLoading] = useState(true)
    const [loadFailed, setLoadFailed] = useState(false)
    const [customerReplyText, setCustomerReplyText] = useState<{ [key: string]: string }>({})
    const [isSubmittingReply, setIsSubmittingReply] = useState<{ [key: string]: boolean }>({})

    // Refetch when the session resolves so an author's own
    // pending review appears without a manual reload (A2-25).
    useEffect(() => {
        fetchReviews()
    }, [productId, session?.user])

    const fetchReviews = async () => {
        try {
            const res = await fetch(`/api/reviews?productId=${productId}`)
            if (!res.ok) throw new Error("reviews load failed")
            const data = await res.json()
            const list = Array.isArray(data) ? data : []
            // Show approved reviews OR pending reviews that belong to the current user
            const relevantReviews = list.filter((r: any) =>
                r.status === 'APPROVED' || (session?.user && r.userId === (session.user as any).id)
            )
            setReviews(relevantReviews)
            setLoadFailed(false)
        } catch (error) {
            console.error("Failed to fetch reviews", error)
            setLoadFailed(true)
        } finally {
            setIsLoading(false)
        }
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!session) {
            toast.error(lang === 'ar' ? 'يجب تسجيل الدخول لإضافة تقييم' : 'You must be logged in to review')
            return
        }
        if (!comment.trim()) return

        setIsSubmitting(true)
        try {
            const res = await fetch("/api/reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ productId, rating, comment })
            })

            if (res.ok) {
                const newReview = await res.json()
                setReviews(prev => [newReview, ...prev])
                setComment("")
                setRating(5)
                toast.success(lang === 'ar' ? 'تم إرسال تقييمك وهو بانتظار الموافقة' : 'Your review was submitted and is pending approval')
            } else {
                // R2 (A2-25): failures are surfaced, never silent.
                toast.error(await readPublicError(res, lang, t("common.load_failed")))
            }
        } catch (error) {
            console.error("Failed to submit review", error)
            toast.error(t("common.load_failed"))
        } finally {
            setIsSubmitting(false)
        }
    }

    const handleSubmitCustomerReply = async (reviewId: string) => {
        const text = customerReplyText[reviewId]
        if (!text?.trim()) return

        setIsSubmittingReply(prev => ({ ...prev, [reviewId]: true }))
        try {
            const res = await fetch(`/api/reviews/${reviewId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ customerReply: text })
            })

            if (res.ok) {
                const updatedReview = await res.json()
                setReviews(prev => prev.map(r => r.id === reviewId ? { 
                    ...r, 
                    messages: updatedReview.messages,
                    customerReply: updatedReview.customerReply, 
                    customerReplyAt: updatedReview.customerReplyAt 
                } : r))
                setCustomerReplyText(prev => ({ ...prev, [reviewId]: "" }))
            } else {
                toast.error(await readPublicError(res, lang, t("common.load_failed")))
            }
        } catch (error) {
            console.error("Failed to submit customer reply", error)
            toast.error(t("common.load_failed"))
        } finally {
            setIsSubmittingReply(prev => ({ ...prev, [reviewId]: false }))
        }
    }

    // R2 (A2-25): average and count use approved reviews only,
    // matching the product header; pending own reviews are shown
    // in the list with their badge but never move the average.
    const approvedReviews = reviews.filter((r) => r.status === 'APPROVED')
    const averageRating = approvedReviews.length > 0
        ? (approvedReviews.reduce((acc, r) => acc + r.rating, 0) / approvedReviews.length).toFixed(1)
        : "0.0"
    const formatDate = (value: string) =>
        new Date(value).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        })
    const formatDateTime = (value: string) =>
        new Date(value).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })

    return (
        <div
            className={`${embedded ? "mt-0 pt-2" : "mt-20 border-t border-border pt-12"} w-full text-start`}
        >
            <h2 className="text-2xl md:text-3xl font-bold mb-8 flex items-center gap-3">
                <Star className="w-8 h-8 text-yellow-500 fill-yellow-500" />
                {lang === 'ar' ? 'تقييمات العملاء' : 'Customer Reviews'}
                <span className="text-lg text-muted-foreground ms-2 font-mono">({approvedReviews.length})</span>
            </h2>

            <div className="grid lg:grid-cols-3 gap-12">
                {/* Stats & Add Review */}
                <div className="lg:col-span-1 space-y-8">
                    {/* Overall Rating */}
                    <div className="bg-card border border-border rounded-3xl p-6 text-center shadow-xl">
                        <div className="text-5xl font-black text-foreground mb-2">{averageRating}</div>
                        <div className="flex justify-center gap-1 mb-2">
                            {[1, 2, 3, 4, 5].map(star => (
                                <Star 
                                    key={star} 
                                    className={`w-5 h-5 ${star <= Math.round(Number(averageRating)) ? 'fill-yellow-500 text-yellow-500' : 'text-muted-foreground/40'}`} 
                                />
                            ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {lang === 'ar' ? `بناءً على ${approvedReviews.length} تقييم` : `Based on ${approvedReviews.length} reviews`}
                        </p>
                    </div>

                    {/* Write Review Form */}
                    <div className="bg-card border border-border rounded-3xl p-6 shadow-xl">
                        <h3 className="font-bold mb-4">{lang === 'ar' ? 'أضف تقييمك' : 'Write a Review'}</h3>
                        {session ? (
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div className="flex gap-2 justify-center mb-6" role="radiogroup" aria-label={t("common.rate_stars")}>
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button
                                            key={star}
                                            type="button"
                                            role="radio"
                                            aria-checked={rating === star}
                                            aria-label={`${star} ${t("common.stars")}`}
                                            onClick={() => setRating(star)}
                                            onMouseEnter={() => setHoverRating(star)}
                                            onMouseLeave={() => setHoverRating(0)}
                                            onFocus={() => setHoverRating(star)}
                                            onBlur={() => setHoverRating(0)}
                                            className="min-h-10 min-w-10 flex items-center justify-center rounded-lg transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                        >
                                            <Star 
                                                className={`w-8 h-8 ${(hoverRating || rating) >= star ? 'fill-yellow-500 text-yellow-500' : 'text-muted-foreground/40'}`} 
                                            />
                                        </button>
                                    ))}
                                </div>
                                <label htmlFor="review-comment" className="sr-only">
                                    {lang === 'ar' ? 'تعليقك' : 'Your comment'}
                                </label>
                                <Textarea variant="bare"
                                    id="review-comment"
                                    value={comment}
                                    onChange={(e) => setComment(e.target.value)}
                                    placeholder={lang === 'ar' ? 'شاركنا رأيك في هذا المنتج...' : 'Share your thoughts on this product...'}
                                    className="w-full bg-background/70 border border-border rounded-xl p-4 text-sm text-foreground focus:border-[#0066FF] focus:outline-none min-h-[120px] resize-y"
                                    required
                                />
                                <button
                                    type="submit"
                                    disabled={isSubmitting || !comment.trim()}
                                    className="nexit-primary w-full flex disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Send className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                                    {isSubmitting 
                                        ? (lang === 'ar' ? 'جاري الإرسال...' : 'Submitting...') 
                                        : (lang === 'ar' ? 'نشر التقييم' : 'Post Review')}
                                </button>
                            </form>
                        ) : (
                            <div className="text-center py-6">
                                <p className="text-sm text-muted-foreground mb-4">
                                    {lang === 'ar' ? 'يجب تسجيل الدخول لإضافة تقييم' : 'Please login to write a review'}
                                </p>
                                <a href="/login" className="text-[#0066FF] font-bold hover:underline">
                                    {lang === 'ar' ? 'تسجيل الدخول' : 'Login Now'}
                                </a>
                            </div>
                        )}
                    </div>
                </div>

                {/* Reviews List */}
                <div className="lg:col-span-2 space-y-6">
                    <p className="text-xs text-muted-foreground">{t("common.reviews_moderated_note")}</p>
                    {isLoading ? (
                        <div className="text-center text-muted-foreground py-12" role="status">{lang === 'ar' ? 'جاري تحميل التقييمات...' : 'Loading reviews...'}</div>
                    ) : loadFailed ? (
                        <div className="bg-card border border-border rounded-3xl p-12 text-center shadow-xl" role="alert">
                            <p className="text-sm text-muted-foreground mb-4">{t("common.load_failed")}</p>
                            <button
                                type="button"
                                onClick={() => { setIsLoading(true); fetchReviews() }}
                                className="nexit-primary nexit-primary-sm"
                            >
                                {t("common.retry")}
                            </button>
                        </div>
                    ) : reviews.length === 0 ? (
                        <div className="bg-card border border-border rounded-3xl p-12 text-center flex flex-col items-center justify-center shadow-xl">
                            <MessageCircle className="w-12 h-12 text-muted-foreground mb-4" />
                            <h3 className="text-lg font-bold text-foreground mb-2">{lang === 'ar' ? 'كن أول من يقيم!' : 'Be the first to review!'}</h3>
                            <p className="text-sm text-muted-foreground">{lang === 'ar' ? 'لم يقم أحد بتقييم هذا المنتج بعد.' : 'No one has reviewed this product yet.'}</p>
                        </div>
                    ) : (
                        reviews.map((review) => (
                            <div key={review.id} className="bg-card border border-border rounded-3xl p-6 transition-all hover:bg-background/70 shadow-lg">
                                <div className="flex items-start justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-bg-secondary flex items-center justify-center text-muted-foreground shrink-0 border border-border">
                                            <User className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-foreground text-sm flex flex-wrap items-center gap-2">
                                                {review.user?.name || review.user?.username || (lang === 'ar' ? 'عميل' : 'Customer')}
                                                {review.verifiedPurchase && (
                                                    <span className="bg-emerald-500/10 text-emerald-500 text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest border border-emerald-500/20">
                                                        {t("common.verified_purchase")}
                                                    </span>
                                                )}
                                            </h4>
                                            <div className="flex items-center gap-1 mt-1">
                                                {[1, 2, 3, 4, 5].map(star => (
                                                    <Star 
                                                        key={star} 
                                                        className={`w-3 h-3 ${star <= review.rating ? 'fill-yellow-500 text-yellow-500' : 'text-muted-foreground/40'}`} 
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-[10px] text-muted-foreground font-mono">
                                            {formatDate(review.createdAt)}
                                        </span>
                                        {review.status === 'PENDING' && (
                                            <span className="bg-yellow-500/10 text-yellow-500 text-[9px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest border border-yellow-500/20">
                                                {lang === 'ar' ? 'بانتظار الموافقة' : 'Pending Approval'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <p className="text-foreground/80 text-sm leading-relaxed mb-4">
                                    {review.comment}
                                </p>

                                {/* Threaded Conversation */}
                                {(review.reply || (review.messages && review.messages.length > 0)) && (
                                    <div className="mt-6 space-y-4 border-t border-border pt-6">
                                        <div className="flex items-center gap-2 mb-2 text-[10px] font-black uppercase tracking-widest text-[#0066FF]">
                                            <MessageCircle className="w-3 h-3" />
                                            {lang === 'ar' ? 'المحادثة' : 'Conversation'}
                                        </div>
                                        
                                        {/* Map through the messages thread */}
                                        {review.messages?.map((msg: any) => (
                                            <div 
                                                key={msg.id} 
                                                className="w-full"
                                            >
                                                <div className={`w-full rounded-2xl p-5 text-sm border ${
                                                    msg.role === 'ADMIN' 
                                                        ? 'bg-[#0066FF]/5 border-[#0066FF]/20 text-white' 
                                                        : 'bg-secondary/60 border-border text-foreground'
                                                }`}>
                                                    <div className="flex items-center justify-between mb-3">
                                                        <div className="flex items-center gap-2">
                                                            {msg.role === 'ADMIN' ? (
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-6 h-6 rounded-full bg-[#0066FF] flex items-center justify-center">
                                                                        <Star className="w-3 h-3 fill-white text-white" />
                                                                    </div>
                                                                    <span className="font-black text-[10px] uppercase tracking-widest text-[#0066FF]">Nexit Team</span>
                                                                </div>
                                                            ) : (
                                                                <div className="flex items-center gap-2">
                                                                    <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center">
                                                                        <User className="w-3 h-3 text-muted-foreground/60" />
                                                                    </div>
                                                                    <span className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">{review.user?.name || (lang === 'ar' ? 'عميل' : 'Customer')}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="text-[10px] font-mono opacity-40">
                                                            {formatDateTime(msg.createdAt)}
                                                        </div>
                                                    </div>
                                                    <p className="leading-relaxed font-medium italic">"{msg.content}"</p>
                                                </div>
                                            </div>
                                        ))}

                                        {/* Input for customer to reply back */}
                                        {session?.user && (session.user as any).id === review.userId && review.status === 'APPROVED' && (
                                            <div className="mt-6 flex gap-2">
                                                <div className="flex-1 relative group">
                                                    <label htmlFor={`review-reply-${review.id}`} className="sr-only">
                                                        {lang === 'ar' ? 'ردك' : 'Your reply'}
                                                    </label>
                                                    <Input variant="bare"
                                                        id={`review-reply-${review.id}`}
                                                        type="text"
                                                        value={customerReplyText[review.id] || ""}
                                                        onChange={(e) => setCustomerReplyText(prev => ({ ...prev, [review.id]: e.target.value }))}
                                                        placeholder={lang === 'ar' ? 'أضف رداً جديداً...' : 'Add a follow-up reply...'}
                                                        className="w-full bg-background/70 border border-border rounded-2xl px-5 py-3 text-xs text-foreground focus:border-[#0066FF]/50 focus:ring-1 focus:ring-[#0066FF]/20 transition-all pe-12"
                                                        onKeyDown={(e) => e.key === 'Enter' && handleSubmitCustomerReply(review.id)}
                                                    />
                                                    <div className="absolute inset-e-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-20 group-focus-within:opacity-100 transition-opacity">
                                                        <Send className={`w-3.5 h-3.5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleSubmitCustomerReply(review.id)}
                                                    disabled={isSubmittingReply[review.id] || !customerReplyText[review.id]?.trim()}
                                                    className="nexit-primary nexit-primary-sm disabled:opacity-50"
                                                >
                                                    {isSubmittingReply[review.id] ? "..." : (lang === 'ar' ? 'إرسال' : 'Send')}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
