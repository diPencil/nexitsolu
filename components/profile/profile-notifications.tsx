"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Bell, CheckCheck, Inbox, Loader2 } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"

/**
 * Customer notifications bell and list (medium win). The backend
 * already existed: GET /api/notifications returns the signed in
 * user's latest 50, PATCH marks one (by id) or all as read. This
 * component is the portal surface for it: a bell with an unread
 * badge and dropdown, plus a full section list. Ownership is
 * enforced server side from the session, never from the URL.
 */

type PortalNotification = {
    id: string
    title: string
    message: string
    type: string
    read: boolean
    createdAt: string
}

function useNotifications() {
    const [items, setItems] = useState<PortalNotification[]>([])
    const [loading, setLoading] = useState(true)
    const [failed, setFailed] = useState(false)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            const res = await fetch("/api/notifications")
            if (!res.ok) throw new Error("notifications load failed")
            const data = await res.json().catch(() => null)
            setItems(Array.isArray(data) ? data : [])
            setFailed(false)
        } catch {
            setFailed(true)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        load()
    }, [load])

    const markRead = useCallback(async (id: string) => {
        setItems((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        )
        try {
            await fetch("/api/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id }),
            })
        } catch {
            // Optimistic state stays; the next load reconciles.
        }
    }, [])

    const markAllRead = useCallback(async () => {
        setItems((prev) => prev.map((n) => ({ ...n, read: true })))
        try {
            await fetch("/api/notifications", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({}),
            })
        } catch {
            // Optimistic state stays; the next load reconciles.
        }
    }, [])

    const unread = items.filter((n) => !n.read).length
    return { items, loading, failed, load, markRead, markAllRead, unread }
}

function NotificationRow({
    item,
    onRead,
}: {
    item: PortalNotification
    onRead: (id: string) => void
}) {
    const { lang, t } = useLanguage()
    return (
        <div
            className={`rounded-2xl border p-4 text-start ${
                item.read
                    ? "border-border bg-foreground/5"
                    : "border-[#0066FF]/30 bg-[#0066FF]/5"
            }`}
        >
            <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-bold text-foreground">{item.title}</p>
                {!item.read && (
                    <span className="shrink-0 rounded-full bg-[#0066FF]/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-[#0066FF]">
                        {t("profile_notifications.unread")}
                    </span>
                )}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {item.message}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                    {new Date(item.createdAt).toLocaleDateString(
                        lang === "ar" ? "ar-EG" : "en-US"
                    )}
                </span>
                {!item.read && (
                    <button
                        type="button"
                        onClick={() => onRead(item.id)}
                        className="text-[11px] font-black uppercase tracking-widest text-[#0066FF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        {t("profile_notifications.mark_read")}
                    </button>
                )}
            </div>
        </div>
    )
}

export function ProfileNotificationsBell({
    onOpenSection,
}: {
    onOpenSection: () => void
}) {
    const { t } = useLanguage()
    const { items, loading, failed, load, markRead, markAllRead, unread } =
        useNotifications()
    const [open, setOpen] = useState(false)
    const rootRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (!open) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setOpen(false)
                rootRef.current?.querySelector("button")?.focus()
            }
        }
        const onClick = (e: MouseEvent) => {
            if (
                rootRef.current &&
                !rootRef.current.contains(e.target as Node)
            ) {
                setOpen(false)
            }
        }
        window.addEventListener("keydown", onKey)
        window.addEventListener("mousedown", onClick)
        return () => {
            window.removeEventListener("keydown", onKey)
            window.removeEventListener("mousedown", onClick)
        }
    }, [open ])

    return (
        <div ref={rootRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label={t("profile_notifications.bell_label")}
                aria-expanded={open}
                className="relative flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
                <Bell className="h-5 w-5" />
                {unread > 0 && (
                    <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0066FF] px-1 text-[10px] font-black text-white">
                        {unread > 99 ? "99+" : unread}
                    </span>
                )}
            </button>
            {open && (
                <div data-lenis-prevent className="absolute end-0 top-full z-50 mt-2 max-h-[calc(100dvh-6rem)] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-3xl border border-border bg-popover p-4 text-popover-foreground shadow-2xl">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <p className="text-sm font-bold text-foreground">
                            {t("profile_notifications.title")}
                        </p>
                        {unread > 0 && (
                            <button
                                type="button"
                                onClick={markAllRead}
                                className="flex items-center gap-1 text-[11px] font-black uppercase tracking-widest text-[#0066FF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                                <CheckCheck className="h-3.5 w-3.5" />
                                {t("profile_notifications.mark_all_read")}
                            </button>
                        )}
                    </div>
                    {loading ? (
                        <div className="flex justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-[#0066FF]" />
                        </div>
                    ) : failed ? (
                        <div className="py-4 text-center">
                            <p className="mb-3 text-sm text-muted-foreground">
                                {t("common.load_failed")}
                            </p>
                            <button
                                type="button"
                                onClick={load}
                                className="nexit-primary nexit-primary-sm"
                            >
                                {t("common.retry")}
                            </button>
                        </div>
                    ) : items.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                            {t("profile_notifications.empty")}
                        </p>
                    ) : (
                        <div className="space-y-3 break-words">
                            {items.slice(0, 20).map((item) => (
                                <NotificationRow
                                    key={item.id}
                                    item={item}
                                    onRead={markRead}
                                />
                            ))}
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setOpen(false)
                            onOpenSection()
                        }}
                        className="mt-3 w-full text-center text-[11px] font-black uppercase tracking-widest text-[#0066FF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                        {t("profile_notifications.nav")}
                    </button>
                </div>
            )}
        </div>
    )
}

export function ProfileNotifications() {
    const { t } = useLanguage()
    const { items, loading, failed, load, markRead, markAllRead, unread } =
        useNotifications()

    return (
        <div className="bg-card dark:bg-zinc-950 border border-border rounded-xl md:rounded-[2.5rem] p-4 sm:p-8 md:p-10 min-w-0 h-full">
            <div className="mb-5 md:mb-8 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-xl md:text-2xl font-bold flex items-center gap-2 md:gap-3">
                        <Bell className="w-5 h-5 md:w-6 md:h-6 text-[#0066FF] shrink-0" />
                        {t("profile_notifications.title")}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {t("profile_notifications.subtitle")}
                    </p>
                </div>
                {unread > 0 && (
                    <button
                        type="button"
                        onClick={markAllRead}
                        className="nexit-primary nexit-primary-sm flex"
                    >
                        <CheckCheck className="w-3.5 h-3.5" />
                        {t("profile_notifications.mark_all_read")}
                    </button>
                )}
            </div>
            {loading ? (
                <div className="py-12 flex justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-[#0066FF]" />
                </div>
            ) : failed ? (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-3"
                >
                    <p className="text-sm text-foreground/85">
                        {t("common.load_failed")}
                    </p>
                    <button
                        type="button"
                        onClick={load}
                        className="nexit-primary nexit-primary-sm"
                    >
                        {t("common.retry")}
                    </button>
                </div>
            ) : items.length === 0 ? (
                <div className="text-center py-8 md:py-12 border-2 border-dashed border-border dark:border-white/5 rounded-2xl md:rounded-3xl">
                    <Inbox className="w-12 h-12 text-foreground/50 mx-auto mb-4" />
                    <p className="font-bold text-foreground">
                        {t("profile_notifications.empty")}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {t("profile_notifications.empty_hint")}
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {items.map((item) => (
                        <NotificationRow
                            key={item.id}
                            item={item}
                            onRead={markRead}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}
