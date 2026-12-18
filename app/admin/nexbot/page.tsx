"use client"

import { useEffect, useState } from "react"
import {
    Bot,
    Check,
    Database,
    HelpCircle,
    Loader2,
    Percent,
    RefreshCw,
    Sparkles,
    Trash2,
    X,
    Zap,
} from "lucide-react"
import { toast } from "sonner"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { Button } from "@/components/ui/actions/button"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { Textarea } from "@/components/ui/forms/textarea"

/**
 * NexBot learning admin surface. Shows answer source stats,
 * pending questions the bot could not answer locally, and the
 * approved knowledge entries. Approving a question teaches NexBot
 * a local answer, so similar questions stop reaching AI.
 */

interface NexbotStats {
    local: number
    cache: number
    approved: number
    ai: number
    unknown: number
    total: number
    localRatio: number
}

interface PendingItem {
    id: string
    question: string
    normalized: string
    lang: string
    intentId: string
    confidence: number
    source: string
    status: string
    answerEn: string
    answerAr: string
    keywords: string[]
    count: number
    createdAt: string
}

interface ApprovedItem {
    id: string
    question: string
    normalized: string
    keywords: string[]
    answerEn: string
    answerAr: string
    lang: string
    learningId: string
    createdAt: string
}

interface NexbotAdminData {
    stats: NexbotStats
    pending: PendingItem[]
    approved: ApprovedItem[]
}

interface Draft {
    answerEn: string
    answerAr: string
    keywords: string
}

const EMPTY_STATS: NexbotStats = {
    local: 0,
    cache: 0,
    approved: 0,
    ai: 0,
    unknown: 0,
    total: 0,
    localRatio: 0,
}

export default function AdminNexbotPage() {
    const { lang, t } = useLanguage()
    const ar = lang === "ar"
    const [stats, setStats] = useState<NexbotStats>(EMPTY_STATS)
    const [pending, setPending] = useState<PendingItem[]>([])
    const [approved, setApproved] = useState<ApprovedItem[]>([])
    const [drafts, setDrafts] = useState<Record<string, Draft>>({})
    const [isLoading, setIsLoading] = useState(true)
    const [busyId, setBusyId] = useState<string | null>(null)

    const load = async () => {
        const result = await adminFetch<NexbotAdminData>("/api/admin/nexbot")
        if (!result.ok || !result.data) {
            toastAdminError(result.error, t("admin.nexbot.load_failed"))
            setIsLoading(false)
            return
        }
        setStats({ ...EMPTY_STATS, ...result.data.stats })
        const pendingRows = ensureArray<PendingItem>(result.data.pending)
        setPending(pendingRows)
        setApproved(ensureArray<ApprovedItem>(result.data.approved))
        setDrafts((previous) => {
            const next: Record<string, Draft> = {}
            for (const row of pendingRows) {
                next[row.id] = previous[row.id] ?? {
                    answerEn: row.answerEn || "",
                    answerAr: row.answerAr || "",
                    keywords: (row.keywords || []).join(", "),
                }
            }
            return next
        })
        setIsLoading(false)
    }

    useEffect(() => {
        load()
        // Load once on mount; language switches only relabel the page.
        // Data reloads after every mutation and from the refresh button.
    }, [])

    const updateDraft = (id: string, patch: Partial<Draft>) => {
        setDrafts((previous) => ({
            ...previous,
            [id]: {
                answerEn: previous[id]?.answerEn ?? "",
                answerAr: previous[id]?.answerAr ?? "",
                keywords: previous[id]?.keywords ?? "",
                ...patch,
            },
        }))
    }

    const postAction = async (
        id: string,
        body: Record<string, unknown>,
        successMessage: string
    ) => {
        setBusyId(id)
        try {
            const result = await adminFetch<{ ok: boolean }>("/api/admin/nexbot", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            })
            if (!result.ok) {
                toastAdminError(result.error, t("admin.nexbot.action_failed"))
                return
            }
            toast.success(successMessage)
            await load()
        } finally {
            setBusyId(null)
        }
    }

    const approve = (item: PendingItem) => {
        const draft = drafts[item.id] ?? {
            answerEn: "",
            answerAr: "",
            keywords: "",
        }
        if (!draft.answerEn.trim() && !draft.answerAr.trim()) {
            toast.error(t("admin.nexbot.answer_required"))
            return
        }
        const keywords = draft.keywords
            .split(/[,،]/)
            .map((keyword) => keyword.trim())
            .filter(Boolean)
        postAction(
            item.id,
            {
                action: "approve",
                id: item.id,
                answerEn: draft.answerEn.trim(),
                answerAr: draft.answerAr.trim(),
                keywords,
            },
            t("admin.nexbot.approve_success")
        )
    }

    const dismiss = (item: PendingItem) => {
        postAction(
            item.id,
            { action: "dismiss", id: item.id },
            t("admin.nexbot.dismiss_success")
        )
    }

    const deleteApproved = (item: ApprovedItem) => {
        if (!window.confirm(t("admin.nexbot.confirm_delete"))) return
        postAction(
            item.id,
            { action: "delete-approved", id: item.id },
            t("admin.nexbot.delete_success")
        )
    }

    const ratioPercent =
        stats.localRatio <= 1
            ? Math.round(stats.localRatio * 100)
            : Math.round(stats.localRatio)

    const statCards = [
        { key: "local", label: t("admin.nexbot.stats_local"), value: stats.local, icon: Zap },
        { key: "cache", label: t("admin.nexbot.stats_cache"), value: stats.cache, icon: Database },
        { key: "approved", label: t("admin.nexbot.stats_approved"), value: stats.approved, icon: Check },
        { key: "ai", label: t("admin.nexbot.stats_ai"), value: stats.ai, icon: Sparkles },
        { key: "unknown", label: t("admin.nexbot.stats_unknown"), value: stats.unknown, icon: HelpCircle },
        {
            key: "ratio",
            label: t("admin.nexbot.stats_local_ratio"),
            value: `${ratioPercent}%`,
            icon: Percent,
        },
    ]

    const fieldClassName =
        "w-full bg-muted/30 border border-border rounded-2xl py-4 px-5 focus:border-[#0066FF] outline-none text-sm"

    return (
        <div className="space-y-8 pb-32">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
                        <Bot className="w-8 h-8 text-[#0066FF]" />
                        {t("admin.nexbot.title")}
                    </h1>
                    <p className="text-muted-foreground max-w-2xl">
                        {t("admin.nexbot.subtitle")}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                        {t("admin.nexbot.stats_total", { count: stats.total })}
                    </p>
                </div>
                <Button
                    variant="bare"
                    onClick={load}
                    className="flex items-center gap-2 bg-card border border-border px-4 py-2.5 rounded-2xl text-sm font-bold hover:border-[#0066FF]/50 transition-all"
                >
                    <RefreshCw className="w-4 h-4" />
                    {t("admin.nexbot.refresh")}
                </Button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                {statCards.map((card) => (
                    <div
                        key={card.key}
                        className="bg-card border border-border rounded-3xl p-5"
                    >
                        <card.icon className="w-5 h-5 text-[#0066FF] mb-3" />
                        <p className="text-2xl font-black">{card.value}</p>
                        <p className="text-[11px] text-muted-foreground font-bold uppercase tracking-widest mt-1">
                            {card.label}
                        </p>
                    </div>
                ))}
            </div>

            {isLoading ? (
                <div className="py-20 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-[#0066FF] mx-auto" />
                    <p className="text-sm text-muted-foreground mt-4">
                        {t("admin.nexbot.loading")}
                    </p>
                </div>
            ) : (
                <>
                    <section className="space-y-4">
                        <div>
                            <h2 className="text-xl font-black">
                                {t("admin.nexbot.pending_title")} ({pending.length})
                            </h2>
                            <p className="text-sm text-muted-foreground mt-1">
                                {t("admin.nexbot.pending_subtitle")}
                            </p>
                        </div>
                        {pending.length === 0 ? (
                            <div className="py-14 text-center bg-card rounded-4xl border border-border text-muted-foreground text-sm px-6">
                                {t("admin.nexbot.pending_empty")}
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {pending.map((item) => {
                                    const draft = drafts[item.id] ?? {
                                        answerEn: "",
                                        answerAr: "",
                                        keywords: "",
                                    }
                                    const busy = busyId === item.id
                                    return (
                                        <article
                                            key={item.id}
                                            className="bg-card border border-border rounded-4xl p-6 space-y-5"
                                        >
                                            <div className="space-y-2">
                                                <p className="text-[10px] text-[#0066FF] font-black uppercase tracking-widest">
                                                    {t("admin.nexbot.question")}
                                                </p>
                                                <p className="font-bold text-base break-words">
                                                    {item.question}
                                                </p>
                                                <p className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                                                    <span>
                                                        {t("admin.nexbot.asked_times", {
                                                            count: item.count,
                                                        })}
                                                    </span>
                                                    <span>
                                                        {t("admin.nexbot.language")}:{" "}
                                                        {item.lang || "-"}
                                                    </span>
                                                    <span>
                                                        {t("admin.nexbot.source")}:{" "}
                                                        {item.source || "-"}
                                                    </span>
                                                    <span>
                                                        {t("admin.nexbot.confidence")}:{" "}
                                                        {Math.round(item.confidence * 100)}%
                                                    </span>
                                                    <span>
                                                        {new Date(item.createdAt).toLocaleDateString(
                                                            ar ? "ar-EG" : "en-US"
                                                        )}
                                                    </span>
                                                </p>
                                            </div>

                                            <div className="grid md:grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <Label htmlFor={`nexbot-answer-en-${item.id}`}>
                                                        {t("admin.nexbot.answer_en")}
                                                    </Label>
                                                    <Textarea
                                                        variant="bare"
                                                        id={`nexbot-answer-en-${item.id}`}
                                                        dir="ltr"
                                                        className={`${fieldClassName} min-h-[110px] text-start`}
                                                        value={draft.answerEn}
                                                        placeholder={t(
                                                            "admin.nexbot.answer_en_placeholder"
                                                        )}
                                                        onChange={(event) =>
                                                            updateDraft(item.id, {
                                                                answerEn: event.target.value,
                                                            })
                                                        }
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <Label htmlFor={`nexbot-answer-ar-${item.id}`}>
                                                        {t("admin.nexbot.answer_ar")}
                                                    </Label>
                                                    <Textarea
                                                        variant="bare"
                                                        id={`nexbot-answer-ar-${item.id}`}
                                                        dir="rtl"
                                                        className={`${fieldClassName} min-h-[110px] text-start`}
                                                        value={draft.answerAr}
                                                        placeholder={t(
                                                            "admin.nexbot.answer_ar_placeholder"
                                                        )}
                                                        onChange={(event) =>
                                                            updateDraft(item.id, {
                                                                answerAr: event.target.value,
                                                            })
                                                        }
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <Label htmlFor={`nexbot-keywords-${item.id}`}>
                                                    {t("admin.nexbot.keywords")}
                                                </Label>
                                                <Input
                                                    variant="bare"
                                                    id={`nexbot-keywords-${item.id}`}
                                                    className={fieldClassName}
                                                    value={draft.keywords}
                                                    placeholder={t(
                                                        "admin.nexbot.keywords_placeholder"
                                                    )}
                                                    onChange={(event) =>
                                                        updateDraft(item.id, {
                                                            keywords: event.target.value,
                                                        })
                                                    }
                                                />
                                                <p className="text-xs text-muted-foreground">
                                                    {t("admin.nexbot.keywords_hint")}
                                                </p>
                                            </div>

                                            <div className="flex flex-wrap gap-3">
                                                <Button
                                                    variant="bare"
                                                    disabled={busy}
                                                    onClick={() => approve(item)}
                                                    className="flex items-center gap-2 bg-[#0066FF] hover:bg-[#0066FF]/90 text-white px-5 py-2.5 rounded-2xl text-sm font-bold shadow-lg shadow-[#0066FF]/20 disabled:opacity-50 transition-all"
                                                >
                                                    {busy ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <Check className="w-4 h-4" />
                                                    )}
                                                    {t("admin.nexbot.approve")}
                                                </Button>
                                                <Button
                                                    variant="bare"
                                                    disabled={busy}
                                                    onClick={() => dismiss(item)}
                                                    className="flex items-center gap-2 bg-card border border-border px-5 py-2.5 rounded-2xl text-sm font-bold hover:border-red-500/50 hover:text-red-500 disabled:opacity-50 transition-all"
                                                >
                                                    <X className="w-4 h-4" />
                                                    {t("admin.nexbot.dismiss")}
                                                </Button>
                                            </div>
                                        </article>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    <section className="space-y-4">
                        <div>
                            <h2 className="text-xl font-black">
                                {t("admin.nexbot.approved_title")} ({approved.length})
                            </h2>
                            <p className="text-sm text-muted-foreground mt-1">
                                {t("admin.nexbot.approved_subtitle")}
                            </p>
                        </div>
                        {approved.length === 0 ? (
                            <div className="py-14 text-center bg-card rounded-4xl border border-border text-muted-foreground text-sm px-6">
                                {t("admin.nexbot.approved_empty")}
                            </div>
                        ) : (
                            <div className="grid lg:grid-cols-2 gap-4">
                                {approved.map((item) => (
                                    <article
                                        key={item.id}
                                        className="bg-card border border-border rounded-4xl p-6 space-y-4"
                                    >
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="space-y-1 min-w-0">
                                                <p className="text-[10px] text-[#0066FF] font-black uppercase tracking-widest">
                                                    {t("admin.nexbot.question")}
                                                </p>
                                                <p className="font-bold break-words">
                                                    {item.question}
                                                </p>
                                            </div>
                                            <Button
                                                variant="bare"
                                                disabled={busyId === item.id}
                                                onClick={() => deleteApproved(item)}
                                                aria-label={t("admin.nexbot.delete")}
                                                className="flex items-center gap-2 border border-border px-3 py-2 rounded-xl text-xs font-bold text-red-500 hover:bg-red-500/10 disabled:opacity-50 transition-all shrink-0"
                                            >
                                                {busyId === item.id ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <Trash2 className="w-4 h-4" />
                                                )}
                                                {t("admin.nexbot.delete")}
                                            </Button>
                                        </div>
                                        <div className="space-y-3 text-sm">
                                            <div>
                                                <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mb-1">
                                                    {t("admin.nexbot.answer_en")}
                                                </p>
                                                <p dir="ltr" className="text-start whitespace-pre-wrap break-words">
                                                    {item.answerEn || t("admin.nexbot.no_answer")}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest mb-1">
                                                    {t("admin.nexbot.answer_ar")}
                                                </p>
                                                <p dir="rtl" className="text-start whitespace-pre-wrap break-words">
                                                    {item.answerAr || t("admin.nexbot.no_answer")}
                                                </p>
                                            </div>
                                            {item.keywords.length > 0 && (
                                                <p className="text-xs text-muted-foreground break-words">
                                                    {t("admin.nexbot.keywords")}:{" "}
                                                    {item.keywords.join(", ")}
                                                </p>
                                            )}
                                            <p className="text-xs text-muted-foreground">
                                                {new Date(item.createdAt).toLocaleDateString(
                                                    ar ? "ar-EG" : "en-US"
                                                )}
                                            </p>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                </>
            )}
        </div>
    )
}
