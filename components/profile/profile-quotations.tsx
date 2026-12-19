"use client"

import { useCallback, useEffect, useState } from "react"
import {
    Check,
    ChevronDown,
    Download,
    FileText,
    Inbox,
    Loader2,
    X,
} from "lucide-react"
import { toast } from "sonner"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { readPublicError } from "@/lib/shared/public-form-error"

/**
 * Customer portal quotations section (item 1): quotations issued to
 * the signed in account plus their own quotation requests. Data
 * comes from /api/profile/quotations, which scopes everything to
 * the session user. Accept maps to APPROVED and reject to REJECTED
 * on the server; both are terminal, so the buttons only render for
 * PENDING and SENT quotations.
 */

type QuotationItem = {
    description?: string
    quantity?: number
    price?: number
}

type Quotation = {
    id: string
    quotationNo: string
    amount: number
    status: string
    notes: string | null
    items: unknown
    subtotal: number | null
    discount: number | null
    tax: number | null
    validUntil: string | null
    createdAt: string
}

type QuotationRequest = {
    id: string
    company: string | null
    service: string | null
    message: string
    status: string
    createdAt: string
}

function asItems(raw: unknown): QuotationItem[] {
    if (!Array.isArray(raw)) return []
    return raw.filter(
        (row): row is QuotationItem =>
            typeof row === "object" && row !== null
    )
}

function money(value: unknown): number {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
}

const STATUS_STYLES: Record<string, string> = {
    PENDING: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
    SENT: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    APPROVED: "bg-green-500/10 text-green-500 border-green-500/20",
    REJECTED: "bg-red-500/10 text-red-500 border-red-500/20",
    EXPIRED: "bg-zinc-500/10 text-muted-foreground border-zinc-500/20",
    REVIEWED: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    QUOTED: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    CONVERTED: "bg-green-500/10 text-green-500 border-green-500/20",
    CLOSED: "bg-zinc-500/10 text-muted-foreground border-zinc-500/20",
}

export function ProfileQuotations() {
    const { lang, t } = useLanguage()
    const [quotations, setQuotations] = useState<Quotation[]>([])
    const [requests, setRequests] = useState<QuotationRequest[]>([])
    const [loading, setLoading] = useState(true)
    const [loadFailed, setLoadFailed] = useState(false)
    const [expandedId, setExpandedId] = useState<string | null>(null)
    const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null)
    const [confirming, setConfirming] = useState<{
        id: string
        action: "accept" | "reject"
    } | null>(null)
    const [respondingId, setRespondingId] = useState<string | null>(null)

    const currency = t("common.currency")
    const formatDate = (value: string) =>
        new Date(value).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")
    const statusLabel = (status: string) => {
        const key = `common.status_${String(status || "").toLowerCase()}`
        const label = t(key)
        return label === key ? status : label
    }
    const statusBadge = (status: string) => (
        <span
            className={`px-3 py-1 rounded-full text-[10px] font-black border shrink-0 ${STATUS_STYLES[status] || STATUS_STYLES.PENDING}`}
        >
            {statusLabel(status)}
        </span>
    )

    const load = useCallback(async () => {
        setLoading(true)
        try {
            const res = await fetch("/api/profile/quotations")
            if (!res.ok) throw new Error("quotations load failed")
            const data = (await res.json().catch(() => null)) as {
                quotations?: Quotation[]
                requests?: QuotationRequest[]
            } | null
            setQuotations(Array.isArray(data?.quotations) ? data.quotations : [])
            setRequests(Array.isArray(data?.requests) ? data.requests : [])
            setLoadFailed(false)
        } catch {
            setLoadFailed(true)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        void load()
    }, [load])

    const respond = async (quotation: Quotation, action: "accept" | "reject") => {
        setRespondingId(quotation.id)
        try {
            const res = await fetch(
                `/api/profile/quotations/${encodeURIComponent(quotation.id)}/respond`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action }),
                }
            )
            if (!res.ok) {
                toast.error(
                    await readPublicError(
                        res,
                        lang,
                        t("profile_quotations.action_failed")
                    )
                )
                return
            }
            const data = (await res.json().catch(() => null)) as {
                status?: string
            } | null
            setQuotations((prev) =>
                prev.map((q) =>
                    q.id === quotation.id
                        ? { ...q, status: data?.status || q.status }
                        : q
                )
            )
            toast.success(
                action === "accept"
                    ? t("profile_quotations.accepted_toast")
                    : t("profile_quotations.rejected_toast")
            )
        } catch {
            toast.error(t("profile_quotations.action_failed"))
        } finally {
            setRespondingId(null)
            setConfirming(null)
        }
    }

    if (loading) {
        return (
            <div className="bg-card dark:bg-zinc-950 border border-border rounded-xl md:rounded-[2.5rem] p-10 flex items-center justify-center min-h-[300px]">
                <Loader2 className="w-8 h-8 animate-spin text-[#0066FF]" />
                <span className="sr-only">{t("profile_quotations.loading")}</span>
            </div>
        )
    }

    return (
        <div className="bg-card dark:bg-zinc-950 border border-border rounded-xl md:rounded-[2.5rem] p-4 sm:p-8 md:p-10 min-w-0 h-full overflow-y-auto">
            <h2 className="text-xl md:text-2xl font-bold mb-2 flex items-center gap-2 md:gap-3">
                <div className="p-2 rounded-xl bg-[#0066FF]/10 shrink-0">
                    <FileText className="w-5 h-5 md:w-6 md:h-6 text-[#0066FF]" />
                </div>
                {t("profile_quotations.title")}
            </h2>
            <p className="text-sm text-muted-foreground mb-6 md:mb-8">
                {t("profile_quotations.subtitle")}
            </p>

            {loadFailed && (
                <div
                    role="alert"
                    className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-3"
                >
                    <p className="text-sm text-foreground/85">
                        {t("common.load_failed")}
                    </p>
                    <button
                        type="button"
                        onClick={() => void load()}
                        className="nexit-primary nexit-primary-sm"
                    >
                        {t("common.retry")}
                    </button>
                </div>
            )}

            <h3 className="text-base md:text-lg font-bold mb-3 md:mb-4">
                {t("profile_quotations.my_quotations")}
            </h3>
            {quotations.length === 0 ? (
                <div className="text-center py-10 md:py-14 border border-dashed border-border dark:border-white/5 rounded-2xl md:rounded-3xl bg-foreground/2 mb-8">
                    <FileText className="w-14 h-14 text-foreground/50 mx-auto mb-4 opacity-20" />
                    <h4 className="text-foreground font-bold text-lg mb-1">
                        {t("profile_quotations.empty_quotations")}
                    </h4>
                    <p className="text-muted-foreground text-sm px-4">
                        {t("profile_quotations.empty_quotations_hint")}
                    </p>
                </div>
            ) : (
                <div className="space-y-3 md:space-y-4 mb-8 md:mb-10">
                    {quotations.map((q) => {
                        const expanded = expandedId === q.id
                        const items = asItems(q.items)
                        const answerable =
                            q.status === "PENDING" || q.status === "SENT"
                        const pastValidUntil = Boolean(
                            q.validUntil &&
                                new Date(q.validUntil).getTime() < Date.now()
                        )
                        const isConfirming = confirming?.id === q.id
                        return (
                            <div
                                key={q.id}
                                className="bg-secondary/50 border border-border rounded-2xl md:rounded-3xl p-4 sm:p-6 hover:border-[#0066FF]/30 transition-all"
                            >
                                <div className="flex flex-wrap justify-between items-start gap-3">
                                    <div className="min-w-0">
                                        <span className="text-[10px] font-black text-[#0066FF] uppercase tracking-widest block mb-1">
                                            {t("profile_quotations.quotation")}
                                        </span>
                                        <h4 className="text-foreground font-bold text-lg break-all">
                                            #{q.quotationNo}
                                        </h4>
                                        <p className="text-muted-foreground text-xs">
                                            {t("profile_quotations.created")}:{" "}
                                            {formatDate(q.createdAt)}
                                            {q.validUntil && (
                                                <>
                                                    {" · "}
                                                    {t("profile_quotations.valid_until")}:{" "}
                                                    {formatDate(q.validUntil)}
                                                </>
                                            )}
                                        </p>
                                    </div>
                                    {statusBadge(q.status)}
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-4 border-t border-border dark:border-white/5">
                                    <div>
                                        <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">
                                            {t("profile_quotations.amount")}
                                        </p>
                                        <p className="text-xl font-black text-foreground">
                                            {money(q.amount).toLocaleString(
                                                lang === "ar" ? "ar-EG" : "en-US"
                                            )}{" "}
                                            {currency}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setExpandedId(expanded ? null : q.id)
                                            }
                                            aria-expanded={expanded}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-foreground/5 px-3 py-2 text-xs font-bold text-foreground/80 transition-colors hover:border-[#0066FF]/30 hover:text-foreground"
                                        >
                                            {expanded
                                                ? t("profile_quotations.hide_details")
                                                : t("profile_quotations.details")}
                                            <ChevronDown
                                                className={`w-3.5 h-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                                            />
                                        </button>
                                        <a
                                            href={`/api/admin/quotations/pdf?id=${encodeURIComponent(q.id)}&lang=${lang}`}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-foreground/5 px-3 py-2 text-xs font-bold text-foreground/80 transition-colors hover:border-[#0066FF]/30 hover:text-foreground"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            {t("profile_quotations.download_pdf")}
                                        </a>
                                    </div>
                                </div>

                                {expanded && (
                                    <div className="mt-4 rounded-2xl border border-border dark:border-white/5 bg-muted dark:bg-black/30 p-4">
                                        {items.length === 0 ? (
                                            <p className="text-sm text-muted-foreground">
                                                {t("profile_quotations.no_items")}
                                            </p>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm">
                                                    <thead>
                                                        <tr className="text-start text-[10px] uppercase tracking-widest text-muted-foreground">
                                                            <th className="text-start font-black pb-2 pe-3">
                                                                {t("profile_quotations.description")}
                                                            </th>
                                                            <th className="text-start font-black pb-2 pe-3">
                                                                {t("profile_quotations.quantity")}
                                                            </th>
                                                            <th className="text-start font-black pb-2 pe-3">
                                                                {t("profile_quotations.unit_price")}
                                                            </th>
                                                            <th className="text-start font-black pb-2">
                                                                {t("profile_quotations.line_total")}
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {items.map((item, index) => (
                                                            <tr
                                                                key={index}
                                                                className="border-t border-border dark:border-white/5"
                                                            >
                                                                <td className="py-2 pe-3 text-foreground/90">
                                                                    {item.description || "-"}
                                                                </td>
                                                                <td className="py-2 pe-3 text-muted-foreground">
                                                                    {money(item.quantity)}
                                                                </td>
                                                                <td className="py-2 pe-3 text-muted-foreground">
                                                                    {money(item.price).toFixed(2)} {currency}
                                                                </td>
                                                                <td className="py-2 font-bold text-foreground">
                                                                    {(money(item.quantity) * money(item.price)).toFixed(2)} {currency}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                        <dl className="mt-4 space-y-1 text-sm">
                                            {q.subtotal != null && (
                                                <div className="flex justify-between gap-3">
                                                    <dt className="text-muted-foreground">
                                                        {t("profile_quotations.subtotal")}
                                                    </dt>
                                                    <dd className="text-foreground/90">
                                                        {money(q.subtotal).toFixed(2)} {currency}
                                                    </dd>
                                                </div>
                                            )}
                                            {q.discount != null && money(q.discount) > 0 && (
                                                <div className="flex justify-between gap-3">
                                                    <dt className="text-muted-foreground">
                                                        {t("profile_quotations.discount")}
                                                    </dt>
                                                    <dd className="text-foreground/90">
                                                        -{money(q.discount).toFixed(2)} {currency}
                                                    </dd>
                                                </div>
                                            )}
                                            {q.tax != null && money(q.tax) > 0 && (
                                                <div className="flex justify-between gap-3">
                                                    <dt className="text-muted-foreground">
                                                        {t("profile_quotations.tax")}
                                                    </dt>
                                                    <dd className="text-foreground/90">
                                                        {money(q.tax)}%
                                                    </dd>
                                                </div>
                                            )}
                                            <div className="flex justify-between gap-3 border-t border-border dark:border-white/5 pt-2 font-bold">
                                                <dt className="text-muted-foreground">
                                                    {t("profile_quotations.amount")}
                                                </dt>
                                                <dd className="text-foreground">
                                                    {money(q.amount).toFixed(2)} {currency}
                                                </dd>
                                            </div>
                                        </dl>
                                        {q.notes && (
                                            <p className="mt-4 text-sm text-muted-foreground whitespace-pre-wrap break-words">
                                                <span className="font-bold text-foreground/80">
                                                    {t("profile_quotations.notes")}:{" "}
                                                </span>
                                                {q.notes}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {answerable && !isConfirming && (
                                    <div className="mt-4 flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={pastValidUntil || respondingId === q.id}
                                            onClick={() =>
                                                setConfirming({ id: q.id, action: "accept" })
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-green-500/10 border border-green-500/30 px-4 py-2 text-xs font-black text-green-500 transition-colors hover:bg-green-500/20 disabled:opacity-40 disabled:cursor-not-allowed"
                                        >
                                            <Check className="w-3.5 h-3.5" />
                                            {t("profile_quotations.accept")}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={respondingId === q.id}
                                            onClick={() =>
                                                setConfirming({ id: q.id, action: "reject" })
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2 text-xs font-black text-red-500 transition-colors hover:bg-red-500/20 disabled:opacity-40"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                            {t("profile_quotations.reject")}
                                        </button>
                                        {pastValidUntil && (
                                            <p className="text-xs text-muted-foreground">
                                                {t("profile_quotations.expired_hint")}
                                            </p>
                                        )}
                                    </div>
                                )}
                                {answerable && isConfirming && confirming && (
                                    <div
                                        role="alert"
                                        className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-yellow-500/30 bg-yellow-500/5 px-4 py-3"
                                    >
                                        <p className="text-sm text-foreground/85">
                                            {confirming.action === "accept"
                                                ? t("profile_quotations.confirm_accept")
                                                : t("profile_quotations.confirm_reject")}
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={respondingId === q.id}
                                                onClick={() =>
                                                    void respond(q, confirming.action)
                                                }
                                                className="nexit-primary nexit-primary-sm disabled:opacity-50"
                                            >
                                                {respondingId === q.id ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    t("profile_quotations.confirm_yes")
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={respondingId === q.id}
                                                onClick={() => setConfirming(null)}
                                                className="rounded-xl border border-border bg-foreground/5 px-3 py-2 text-xs font-bold text-foreground/80 transition-colors hover:text-foreground disabled:opacity-50"
                                            >
                                                {t("profile_quotations.cancel")}
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {!answerable && (
                                    <p className="mt-3 text-xs text-muted-foreground">
                                        {t("profile_quotations.final_hint")}
                                    </p>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}

            <h3 className="text-base md:text-lg font-bold mb-3 md:mb-4">
                {t("profile_quotations.my_requests")}
            </h3>
            {requests.length === 0 ? (
                <div className="text-center py-10 md:py-14 border border-dashed border-border dark:border-white/5 rounded-2xl md:rounded-3xl bg-foreground/2">
                    <Inbox className="w-14 h-14 text-foreground/50 mx-auto mb-4 opacity-20" />
                    <h4 className="text-foreground font-bold text-lg mb-1">
                        {t("profile_quotations.empty_requests")}
                    </h4>
                    <p className="text-muted-foreground text-sm px-4">
                        {t("profile_quotations.empty_requests_hint")}
                    </p>
                </div>
            ) : (
                <div className="space-y-3 md:space-y-4">
                    {requests.map((request) => {
                        const expanded = expandedRequestId === request.id
                        return (
                            <div
                                key={request.id}
                                className="bg-secondary/50 border border-border rounded-2xl md:rounded-3xl p-4 sm:p-6 hover:border-[#0066FF]/30 transition-all"
                            >
                                <div className="flex flex-wrap justify-between items-start gap-3">
                                    <div className="min-w-0">
                                        <h4 className="text-foreground font-bold break-words">
                                            {request.service ||
                                                t("profile_quotations.request")}
                                        </h4>
                                        <p className="text-muted-foreground text-xs mt-1">
                                            {t("profile_quotations.created")}:{" "}
                                            {formatDate(request.createdAt)}
                                            {request.company && (
                                                <>
                                                    {" · "}
                                                    {t("profile_quotations.company")}:{" "}
                                                    {request.company}
                                                </>
                                            )}
                                        </p>
                                    </div>
                                    {statusBadge(request.status)}
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setExpandedRequestId(
                                            expanded ? null : request.id
                                        )
                                    }
                                    aria-expanded={expanded}
                                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-border bg-foreground/5 px-3 py-2 text-xs font-bold text-foreground/80 transition-colors hover:border-[#0066FF]/30 hover:text-foreground"
                                >
                                    {expanded
                                        ? t("profile_quotations.hide_details")
                                        : t("profile_quotations.details")}
                                    <ChevronDown
                                        className={`w-3.5 h-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                                    />
                                </button>
                                {expanded && (
                                    <p className="mt-3 rounded-2xl border border-border dark:border-white/5 bg-muted dark:bg-black/30 p-4 text-sm text-muted-foreground whitespace-pre-wrap break-words">
                                        <span className="font-bold text-foreground/80">
                                            {t("profile_quotations.message")}:{" "}
                                        </span>
                                        {request.message}
                                    </p>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
