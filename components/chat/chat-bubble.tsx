"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { X, Send, Loader2, CheckCheck, History, ArrowLeft, Clock } from "lucide-react"
import { useSession } from "next-auth/react"
import { pusherClient } from "@/lib/messaging/pusher-client"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { usePathname } from "next/navigation"
import { toast } from "sonner"
import { Input } from "@/components/ui/forms/input"
import Link from "next/link"
import Image from "next/image"

const TEASER_DISMISSAL_KEY = "nexit-chat-teaser-explicit-dismissal"

export function ChatBubble() {
    const { data: session, status } = useSession()
    const { lang, t } = useLanguage()
    const pathname = usePathname()
    const [isOpen, setIsOpen] = useState(false)
    const [messages, setMessages] = useState<any[]>([])
    const [input, setInput] = useState("")
    const [messageState, setMessageState] = useState<"loading" | "ready" | "error">("loading")
    const [isLoading, setIsLoading] = useState(false)
    const [isClosed, setIsClosed] = useState(false)
    const [closeReason, setCloseReason] = useState<string | null>(null)
    const [view, setView] = useState<'chat' | 'history'>('chat')
    const [conversations, setConversations] = useState<any[]>([])
    const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
    const [isLoadingConversations, setIsLoadingConversations] = useState(false)
    const [showTeaser, setShowTeaser] = useState(false)
    const prefersReducedMotion = useReducedMotion()
    const scrollRef = useRef<HTMLDivElement>(null)

    // Only the greeting's own close button dismisses it for the session.
    const teaserDismissed = useRef(false)
    useEffect(() => {
        if (isOpen || teaserDismissed.current) return
        try {
            if (sessionStorage.getItem(TEASER_DISMISSAL_KEY) === "1") return
        } catch {
            // Keep using the in-memory preference when storage is unavailable.
        }
        const timer = setTimeout(() => setShowTeaser(true), 1500)
        return () => clearTimeout(timer)
    }, [isOpen])

    const dismissTeaser = () => {
        teaserDismissed.current = true
        setShowTeaser(false)
        try {
            sessionStorage.setItem(TEASER_DISMISSAL_KEY, "1")
        } catch {
            // sessionStorage unavailable; hiding for this page view is enough.
        }
    }

    const fetchConversations = async () => {
        setIsLoadingConversations(true)
        try {
            const res = await fetch("/api/messages/conversations")
            if (res.ok) {
                const data = await res.json().catch(() => null)
                setConversations(Array.isArray(data) ? data : [])
            } else {
                toast.error(t("common.load_failed"))
            }
        } catch (error) {
            console.error("Failed to fetch conversations")
        } finally {
            setIsLoadingConversations(false)
        }
    }

    useEffect(() => {
        if (!session?.user || !isOpen) return

        let active = true
        setMessageState("loading")
        const fetchMsgs = () => {
            const url = selectedConversationId 
                ? `/api/messages?conversationId=${selectedConversationId}`
                : "/api/messages"
            fetch(url)
                .then(res => {
                    if (!res.ok) throw new Error("Message load failed")
                    return res.json()
                })
                .then(data => {
                    if (!active) return
                    if (!Array.isArray(data)) throw new Error("Invalid message list")
                    setMessageState("ready")
                    // messages in DB are desc (newest first), we want asc for chat view
                    setMessages([...data].reverse())
                    
                    // Update closure status based on the messages' conversation if selected
                    if (selectedConversationId && data.length > 0 && data[0].conversation) {
                        setIsClosed(data[0].conversation.status === "CLOSED")
                        setCloseReason(data[0].conversation.closedReason)
                    }
                })
                .catch(() => {
                    if (active) setMessageState("error")
                })
        }

        fetchMsgs()

        // Poll messages as fallback
        const msgInterval = setInterval(fetchMsgs, 5000)

        // Fetch general profile closure status (for the latest active chat)
        if (!selectedConversationId) {
            fetch("/api/profile")
                    .then(res => (res.ok ? res.json() : null))
                    .then(data => {
                        if (!data) return
                        setIsClosed(Boolean(data.isSupportClosed))
                        setCloseReason(data.closedReason ?? null)
                    })
                    .catch(() => {})
        }

        // Subscribe to real-time events
        const userId = (session.user as any).id
        
        const channel = pusherClient.subscribe(`private-user-${userId}`)

        channel.bind("new-message", (data: any) => {
            if (!selectedConversationId || data.conversationId === selectedConversationId) {
                setMessages(prev => {
                    const exists = prev.find(m => m.id === data.id)
                    if (exists) return prev
                    return [...prev, data]
                })
                setIsClosed(false)
                setCloseReason(null)
            }
        })

        channel.bind("conversation-closed", (data: any) => {
            if (!selectedConversationId || data.id === selectedConversationId) {
                setIsClosed(true)
                setCloseReason(data.reason)
            }
        })

        return () => {
            active = false
            clearInterval(msgInterval)
            pusherClient.unsubscribe(`private-user-${userId}`)
        }
    }, [session, isOpen, selectedConversationId])

    useEffect(() => {
        scrollRef.current?.scrollIntoView({ behavior: "smooth" })
    }, [messages])

    useEffect(() => {
        if (!isOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsOpen(false)
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [isOpen])

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!input.trim() || isLoading) return

        setIsLoading(true)
        try {
            const res = await fetch("/api/messages", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                // R1 (A2-02): reply into the selected ticket.
                body: JSON.stringify({
                    content: input,
                    ...(selectedConversationId
                        ? { conversationId: selectedConversationId }
                        : {}),
                })
            })
            if (res.ok) {
                const msg = await res.json().catch(() => null)
                setInput("")
                // Follow the thread the server actually used.
                if (msg?.conversationId && msg.conversationId !== selectedConversationId) {
                    setSelectedConversationId(msg.conversationId)
                }
            } else {
                const errText = await res.text()
                const detail =
                    res.status === 500 && errText.includes("No admin")
                        ? (lang === "ar"
                            ? "لا يوجد مسؤول مرتبط بالنظام. أضف حساباً بدور ADMIN."
                            : "No admin account in the system. Add a user with ADMIN role.")
                        : errText || (lang === "ar" ? "تعذر إرسال الرسالة" : "Could not send message")
                toast.error(detail)
            }
        } catch (error) {
            console.error("Failed to send", error)
            toast.error(lang === "ar" ? "تعذر إرسال الرسالة" : "Could not send message")
        } finally {
            setIsLoading(false)
        }
    }

    const [isMounted, setIsMounted] = useState(false)
    useEffect(() => setIsMounted(true), [])

    if (
        !isMounted ||
        pathname?.includes("/nexbot") ||
        pathname?.startsWith("/profile") ||
        pathname?.startsWith("/admin")
    )
        return null

    const isGuest = !session?.user
    const myUserId = String((session?.user as any)?.id ?? "")
    const isViewerAdmin = (session?.user as any)?.role === "ADMIN"

    return (
        <div className={`fixed inset-e-4 z-9999 md:inset-e-5 ${
            process.env.NODE_ENV === "development" && lang === "ar"
                ? "bottom-16"
                : "bottom-4 md:bottom-5"
        }`}>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        role="dialog"
                        aria-label={lang === 'ar' ? 'دعم نيكسيت' : 'NexIT Support'}
                        initial={{ opacity: 0, y: 100, scale: 0.8 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 100, scale: 0.8 }}
                        className="absolute bottom-14 inset-e-0 w-[calc(100vw-2rem)] max-w-[min(100vw-2rem,380px)] sm:max-w-[340px] md:bottom-16 md:max-w-[320px] h-[min(420px,58dvh)] md:h-[min(480px,58dvh)] bg-popover border border-border rounded-2xl md:rounded-3xl shadow-2xl flex flex-col overflow-hidden backdrop-blur-3xl"
                    >
                        {/* Header */}
                        <div className="p-3 sm:p-4 bg-[#0066FF] text-white flex items-center justify-between gap-2 shrink-0">
                            <div className="flex min-w-0 items-center gap-2">
                                {!isGuest && view === 'chat' && selectedConversationId ? (
                                    <button
                                        type="button"
                                        aria-label={lang === 'ar' ? 'العودة إلى السجل' : 'Back to history'}
                                        onClick={() => {
                                            setView('history')
                                            setSelectedConversationId(null)
                                        }}
                                        className="min-h-10 min-w-10 flex items-center justify-center -ms-2 hover:bg-white/10 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                                    >
                                        <ArrowLeft className={`w-5 h-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                                    </button>
                                ) : (
                                    <div className="w-10 h-10 shrink-0 rounded-2xl bg-white flex items-center justify-center">
                                        <Image src="/superfeliz.svg" alt="SuperFeliz" width={32} height={32} className="w-7 h-7 object-contain" />
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <h3 className="truncate text-sm font-bold">
                                        {!isGuest && view === 'history' ? (lang === 'ar' ? 'سجل المحادثات' : 'History') : (lang === 'ar' ? 'دعم نيكسيت' : 'NexIT Support')}
                                    </h3>
                                    <p className="truncate text-xs text-white/90">{t("common.support_subtitle")}</p>
                                </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                                {!isGuest && view === 'chat' && !selectedConversationId && (
                                    <button
                                        type="button"
                                        aria-label={lang === 'ar' ? 'سجل المحادثات' : 'Conversation history'}
                                        onClick={() => {
                                            setView('history')
                                            fetchConversations()
                                        }}
                                        className="min-h-10 min-w-10 flex items-center justify-center hover:bg-white/10 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                                        title={lang === 'ar' ? 'السجل' : 'History'}
                                    >
                                        <History className="w-5 h-5" />
                                    </button>
                                )}
                                {!isGuest && view === 'history' && (
                                    <button
                                        type="button"
                                        onClick={() => setView('chat')}
                                        className="min-h-10 px-3 hover:bg-white/10 rounded-full transition-all text-xs font-bold uppercase tracking-wider focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                                    >
                                        {lang === 'ar' ? 'الدردشة' : 'Chat'}
                                    </button>
                                )}
                                <button type="button" aria-label={t("common.close")} onClick={() => setIsOpen(false)} className="min-h-10 min-w-10 flex items-center justify-center hover:bg-white/10 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>

                        {status === "loading" ? (
                            <div role="status" className="grid flex-1 place-items-center text-sm">{t("common.loading")}</div>
                        ) : isGuest ? (
                            <div className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4 bg-background/70" data-lenis-prevent="true">
                                <p className="text-sm leading-relaxed text-foreground/85">
                                    {t("common.guest_support_body")}
                                </p>
                                <div className="space-y-2">
                                    <Link
                                        href="/login"
                                        onClick={() => setIsOpen(false)}
                                        className="nexit-primary nexit-primary-sm w-full"
                                    >
                                        {t("common.sign_in")}
                                    </Link>
                                    <Link
                                        href="/nexbot"
                                        onClick={() => setIsOpen(false)}
                                        className="flex w-full items-center justify-center rounded-full border border-border px-4 py-2.5 text-xs font-bold ltr:uppercase ltr:tracking-widest hover:bg-muted transition-colors"
                                    >
                                        {t("common.ask_nexbot")}
                                    </Link>
                                    <Link
                                        href="/contact"
                                        onClick={() => setIsOpen(false)}
                                        className="flex w-full items-center justify-center rounded-full border border-border px-4 py-2.5 text-xs font-bold ltr:uppercase ltr:tracking-widest hover:bg-muted transition-colors"
                                    >
                                        {t("common.contact_us")}
                                    </Link>
                                </div>
                            </div>
                        ) : view === 'history' ? (
                            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/70">
                                {isLoadingConversations ? (
                                    <div className="flex items-center justify-center h-full">
                                        <Loader2 className="w-6 h-6 animate-spin text-[#0066FF]" />
                                    </div>
                                ) : conversations.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center h-full text-center p-6">
                                        <Clock className="w-12 h-12 text-muted-foreground mb-4" />
                                        <p className="text-muted-foreground text-sm">
                                            {lang === 'ar' ? 'لا يوجد سجل محادثات بعد' : 'No conversation history yet'}
                                        </p>
                                    </div>
                                ) : (
                                    conversations.map(conv => (
                                        <button
                                            key={conv.id}
                                            onClick={() => {
                                                setSelectedConversationId(conv.id)
                                                setView('chat')
                                            }}
                                            className="w-full p-4 rounded-3xl bg-secondary border border-border hover:bg-muted transition-all text-start flex items-center justify-between group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                                        >
                                            <div className="flex-1 min-w-0" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-[10px] font-bold text-[#0066FF] uppercase tracking-tighter bg-blue-500/10 px-2 py-0.5 rounded-lg">
                                                        {conv.ticketId}
                                                    </span>
                                                    <span className={`text-[8px] font-bold px-2 py-0.5 rounded-lg uppercase ${
                                                        conv.status === 'OPEN' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-muted/80 text-muted-foreground'
                                                    }`}>
                                                        {conv.status === 'OPEN' ? (lang === 'ar' ? 'نشط' : 'Active') : (lang === 'ar' ? 'مغلق' : 'Closed')}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-foreground/80 truncate font-medium">
                                                    {conv.messages?.[0]?.content || (lang === 'ar' ? 'لا توجد رسائل' : 'No messages')}
                                                </p>
                                                <p className="text-[8px] text-muted-foreground mt-2 uppercase font-black">
                                                    {new Date(conv.createdAt).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                                </p>
                                            </div>
                                            <ArrowLeft className={`w-4 h-4 text-muted-foreground/80 group-hover:text-[#0066FF] transition-all transform ${lang === 'ar' ? '' : 'rotate-180'}`} />
                                        </button>
                                    ))
                                )}
                            </div>
                        ) : (
                            <>
                                {/* Messages Area */}
                                <div 
                                    className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 scrollbar-thin scrollbar-thumb-[#0066FF]/40 hover:scrollbar-thumb-[#0066FF]/60 scrollbar-track-transparent overscroll-contain"
                                    data-lenis-prevent
                                >
                                    {messages.length === 0 && !isClosed && (
                                        <p role="status" className="w-fit rounded-2xl rounded-ss-sm bg-muted px-4 py-3 text-sm leading-relaxed text-foreground">
                                            {messageState === "loading" ? t("common.loading")
                                                : messageState === "error" ? t("common.load_failed")
                                                : t("common.support_welcome")}
                                        </p>
                                    )}
                                    {messages.map((m, i) => {
                                        const isMine =
                                            Boolean(myUserId) &&
                                            String(m.senderId ?? "") === myUserId
                                        const isFromAdmin = m.sender?.role === "ADMIN"
                                        const showNexitSupportLine =
                                            (!isMine && isFromAdmin) || (isMine && isViewerAdmin)
                                        const supportLineColor = isViewerAdmin
                                            ? "text-foreground"
                                            : "text-[#0066FF]"
                                        return (
                                            <div key={m.id || i} className={`flex flex-col gap-2 w-full ${isMine ? 'items-end' : 'items-start'}`}>
                                                <div className={`max-w-[85%] p-3 rounded-2xl text-xs sm:text-sm shadow-md whitespace-pre-wrap ${isMine ? 'bg-[#0066FF] text-primary-foreground rounded-ee-none' : 'bg-secondary text-foreground rounded-es-none border border-border'
                                                    }`}>
                                                    {showNexitSupportLine && (
                                                        <span
                                                            className={`mb-1.5 block text-[10px] font-bold uppercase tracking-wide ${supportLineColor}`}
                                                        >
                                                            {lang === "ar" ? "دعم نيكسيت" : "NexIT Support"}
                                                        </span>
                                                    )}
                                                    <p>{m.content}</p>
                                                    <span className="text-[8px] opacity-40 mt-1 block text-end">
                                                        {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </div>
                                            </div>
                                        )
                                    })}
                                    <div ref={scrollRef} />
                                </div>

                                {/* Input Area */}
                                {isClosed ? (
                                    <div className="p-8 border-t border-border bg-muted/50 text-center space-y-3 shrink-0">
                                        <div className="w-12 h-12 rounded-full bg-[#0066FF]/10 text-[#0066FF] flex items-center justify-center mx-auto">
                                            <CheckCheck className="w-6 h-6" />
                                        </div>
                                        <h4 className="text-foreground font-bold text-sm">
                                            {lang === 'ar' ? 'تم إغلاق المحادثة' : 'Conversation Closed'}
                                        </h4>
                                        <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">
                                            {lang === 'ar' 
                                                ? `السبب: ${closeReason === 'resolved' ? 'تم الحل' : (closeReason === 'phone' ? 'تواصل هاتفياً' : (closeReason === 'followup' ? 'متابعة' : 'أخرى'))}`
                                                : `Reason: ${closeReason === 'resolved' ? 'Resolved' : (closeReason === 'phone' ? 'Phone' : (closeReason === 'followup' ? 'Follow-up' : 'Other'))}`}
                                        </p>
                                        <button 
                                            onClick={() => {
                                                setIsClosed(false);
                                                setSelectedConversationId(null);
                                                setView('chat');
                                            }}
                                            className="nexit-primary nexit-primary-sm w-full"
                                        >
                                            {lang === 'ar' ? 'بدء محادثة جديدة' : 'Start New Conversation'}
                                        </button>
                                    </div>
                                ) : (
                                    <form onSubmit={handleSend} className="p-4 sm:p-5 border-t border-border bg-muted/30 flex gap-2 sm:gap-3 shrink-0">
                                        <label htmlFor="support-message-input" className="sr-only">
                                            {lang === 'ar' ? 'رسالتك' : 'Your message'}
                                        </label>
                                        <Input variant="bare"
                                            id="support-message-input"
                                            autoComplete="off"
                                            value={input}
                                            onChange={(e) => setInput(e.target.value)}
                                            placeholder={lang === 'ar' ? 'اكتب رسالتك...' : "Type your message..."}
                                            className="min-w-0 flex-1 min-h-11 bg-background border border-border rounded-xl px-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary outline-none transition-all"
                                        />
                                        <button
                                            type="submit"
                                            aria-label={lang === 'ar' ? 'إرسال الرسالة' : 'Send message'}
                                            disabled={isLoading || !input.trim()}
                                            className="h-11 w-11 shrink-0 rounded-xl bg-[#0066FF] text-primary-foreground flex items-center justify-center hover:bg-blue-600 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50"
                                        >
                                            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                        </button>
                                    </form>
                                )}
                            </>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showTeaser && !isOpen && (
                    <motion.div
                        dir={lang === "ar" ? "rtl" : "ltr"}
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: lang === "ar" ? -10 : 10, scale: 0.95 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: lang === "ar" ? -10 : 10, scale: 0.95 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className="absolute bottom-0.5 end-full me-3 w-[min(250px,calc(100vw-6.5rem))]"
                    >
                        <div className="relative rounded-2xl rounded-ee-md border border-border bg-popover px-3.5 py-3 shadow-2xl">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowTeaser(false)
                                    setIsOpen(true)
                                }}
                                aria-label={lang === "ar" ? "فتح الدردشة" : "Open chat"}
                                className="block w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-lg"
                            >
                                <span aria-live="polite" className="block pe-4 text-[13px] leading-snug text-foreground">
                                    {lang === "ar"
                                        ? "أهلًا، أنا Feliz Oper. أقدر أساعدك في ايه النهاردة؟"
                                        : "Hi, I am Feliz Oper. How can I help you today?"}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={dismissTeaser}
                                aria-label={lang === "ar" ? "إغلاق الرسالة" : "Dismiss message"}
                                className="absolute end-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                            <span
                                aria-hidden="true"
                                className="absolute -end-[5px] bottom-3 h-2.5 w-2.5 rotate-45 border-b border-e border-border bg-popover"
                            />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <button
                type="button"
                onClick={() => {
                    setShowTeaser(false)
                    setIsOpen(!isOpen)
                }}
                className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#0066FF] shadow-lg shadow-blue-500/25 hover:scale-105 active:scale-95 transition-transform md:h-12 md:w-12"
                aria-expanded={isOpen}
                aria-label={isOpen ? (lang === "ar" ? "إغلاق الدردشة" : "Close chat") : (lang === "ar" ? "فتح الدردشة" : "Open chat")}
            >
                {isOpen ? <X className="w-5 h-5 md:w-6 md:h-6" /> : <Image src="/superfeliz.svg" alt="SuperFeliz" width={32} height={32} className="w-7 h-7 md:w-8 md:h-8 object-contain" />}
            </button>
        </div>
    )
}
