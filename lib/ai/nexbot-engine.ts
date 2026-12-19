import { prisma } from "@/lib/db/prisma";
import { serviceQuestion, serviceSuggestions } from "./nexbot-context";
import {
    NEXBOT_INITIAL_SUGGESTIONS,
    intentAnswer,
    type NexbotIntent,
    type NexbotLang,
} from "@/lib/ai/nexbot-kb";
import {
    MATCH_THRESHOLD,
    matchIntent,
    normalizeText,
} from "@/lib/ai/nexbot-matcher";

/**
 * NexBot learning engine (server only).
 *
 * Storage uses the existing ActivityLog table, so no schema change
 * is needed. Categories:
 * - "nexbot-learning": action "question", metadata { question,
 *   normalized, lang, intentId, confidence, source, status,
 *   answerEn, answerAr, keywords, count }
 * - "nexbot-kb": approved entries, metadata { question, normalized,
 *   keywords, answerEn, answerAr, lang, learningId }
 * - "nexbot-cache": cached AI answers, metadata { normalized, lang,
 *   response, intentId }
 * - "nexbot-stats": action is the answer source (local, cache,
 *   approved, ai, unknown), metadata { intentId, lang }
 *
 * Privacy: emails and phone numbers are stripped from logged
 * questions and cached answers, questions are capped at 500
 * characters, and no user identity or IP is stored for learning,
 * cache, or stats rows.
 *
 * Every database operation is fail-soft: a database problem returns
 * null, an empty admin payload, or an error result instead of
 * breaking the chat.
 */

export interface NexbotLocalResult {
    response: string;
    source: "local" | "cache" | "approved";
    intentId: string;
    confidence: number;
    suggestions: { label: string; message: string }[];
}

export type NexbotStatSource =
    | "local"
    | "cache"
    | "approved"
    | "ai"
    | "unknown";

export interface NexbotStats {
    local: number;
    cache: number;
    approved: number;
    ai: number;
    unknown: number;
    total: number;
    /** Share answered without AI, as a ratio between 0 and 1. */
    localRatio: number;
}

export interface NexbotPendingItem {
    id: string;
    question: string;
    normalized: string;
    lang: string;
    intentId: string;
    confidence: number;
    source: string;
    status: string;
    answerEn: string;
    answerAr: string;
    keywords: string[];
    count: number;
    createdAt: string;
}

export interface NexbotApprovedItem {
    id: string;
    question: string;
    normalized: string;
    keywords: string[];
    answerEn: string;
    answerAr: string;
    lang: string;
    learningId: string;
    createdAt: string;
}

export interface NexbotAdminData {
    stats: NexbotStats;
    pending: NexbotPendingItem[];
    approved: NexbotApprovedItem[];
}

export type NexbotMutationResult =
    | { ok: true }
    | { ok: false; reason: "not-found" | "already-approved" | "error" };

const LEARNING_CATEGORY = "nexbot-learning";
const KB_CATEGORY = "nexbot-kb";
const CACHE_CATEGORY = "nexbot-cache";
const STATS_CATEGORY = "nexbot-stats";
const QUESTION_MAX = 500;
const ANSWER_MAX = 4000;
const APPROVED_ID_PREFIX = "approved:";

// ------------------------------------------------------------------
// Small narrowing helpers for ActivityLog.metadata (Prisma Json).
// ------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function metaString(meta: Record<string, unknown>, key: string): string {
    const value = meta[key];
    return typeof value === "string" ? value : "";
}

function metaNumber(meta: Record<string, unknown>, key: string): number {
    const value = meta[key];
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function metaStringArray(meta: Record<string, unknown>, key: string): string[] {
    const value = meta[key];
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === "string");
}

function rowMeta(metadata: unknown): Record<string, unknown> {
    return isRecord(metadata) ? metadata : {};
}

// ------------------------------------------------------------------
// Privacy and normalization helpers.
// ------------------------------------------------------------------

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Phone-like runs: optional +, then digits with spaces, dashes or
// parentheses. Requires at least 8 digits so prices and years in a
// question are not stripped.
const PHONE_RE = /\+?\d[\d\s().-]{6,}\d/g;

export function stripPii(text: string): string {
    return text
        .replace(EMAIL_RE, "[email]")
        .replace(PHONE_RE, (match) => {
            const digits = match.replace(/\D/g, "");
            return digits.length >= 8 ? "[phone]" : match;
        });
}

function cleanQuestion(message: string): string {
    return stripPii(message.trim()).slice(0, QUESTION_MAX);
}

function normalizedQuestion(message: string): string {
    return normalizeText(cleanQuestion(message));
}

/**
 * Short stable key stored in ActivityLog.resourceId so dedupe and
 * cache lookups can query by category plus this key instead of
 * scanning metadata JSON. Candidates are always verified against
 * the real normalized text, so a hash collision cannot serve a
 * wrong answer.
 */
function resourceKey(value: string): string {
    let hash = 5381;
    for (let i = 0; i < value.length; i += 1) {
        hash = ((hash << 5) + hash + value.charCodeAt(i)) >>> 0;
    }
    return `nb-${hash.toString(36)}-${value.length}`;
}

function cleanKeywords(keywords: string[]): string[] {
    const seen = new Set<string>();
    const cleaned: string[] = [];
    for (const keyword of keywords) {
        const value = keyword.trim().slice(0, 80);
        const key = value.toLowerCase();
        if (!value || seen.has(key)) continue;
        seen.add(key);
        cleaned.push(value);
        if (cleaned.length >= 20) break;
    }
    return cleaned;
}

// ------------------------------------------------------------------
// Suggestion and link shapes from the knowledge base. These are
// normalized defensively so string lists and label/message objects
// both work.
// ------------------------------------------------------------------

function toSuggestion(value: unknown): { label: string; message: string } | null {
    if (typeof value === "string") {
        const text = value.trim();
        return text ? { label: text, message: text } : null;
    }
    if (isRecord(value)) {
        const label =
            typeof value.label === "string" ? value.label.trim() : "";
        const message =
            typeof value.message === "string" ? value.message.trim() : "";
        const text = message || label;
        return text ? { label: label || text, message: text } : null;
    }
    return null;
}

function suggestionList(
    value: unknown,
    lang: NexbotLang
): { label: string; message: string }[] {
    let list: unknown = value;
    if (isRecord(value)) {
        list = value[lang] ?? value.en ?? value.ar;
    }
    if (!Array.isArray(list)) return [];
    const suggestions: { label: string; message: string }[] = [];
    for (const item of list) {
        const suggestion = toSuggestion(item);
        if (suggestion) suggestions.push(suggestion);
        if (suggestions.length >= 6) break;
    }
    return suggestions;
}

function initialSuggestions(
    lang: NexbotLang
): { label: string; message: string }[] {
    return suggestionList(NEXBOT_INITIAL_SUGGESTIONS as unknown, lang);
}

function intentSuggestions(
    intent: NexbotIntent,
    lang: NexbotLang
): { label: string; message: string }[] {
    const related = serviceSuggestions(intent, lang);
    if (related.length) return related;
    const own = suggestionList(intent.suggestions as unknown, lang);
    return own.length > 0 ? own : initialSuggestions(lang);
}

/** Append intent links as Markdown when the answer lacks them. */
function withLinks(response: string, intent: NexbotIntent, lang: NexbotLang): string {
    const links: unknown = intent.links;
    if (!Array.isArray(links) || links.length === 0) return response;
    const lines: string[] = [];
    for (const link of links) {
        let href = "";
        let label = "";
        if (typeof link === "string") {
            href = link.trim();
            label = href;
        } else if (isRecord(link)) {
            href = typeof link.href === "string" ? link.href.trim() : "";
            const localizedLabel = lang === "ar" ? link.labelAr : link.labelEn;
            if (typeof localizedLabel === "string" && localizedLabel.trim()) {
                label = localizedLabel.trim();
            } else if (typeof link.label === "string") {
                label = link.label.trim();
            } else if (isRecord(link.label)) {
                const localized = link.label[lang] ?? link.label.en;
                label = typeof localized === "string" ? localized.trim() : "";
            }
        }
        if (href && !response.includes(href)) {
            lines.push(`[${label || href}](${href})`);
        }
    }
    return lines.length > 0 ? `${response}\n\n${lines.join(" | ")}` : response;
}

function answerForIntent(intent: NexbotIntent, lang: NexbotLang): string {
    let response = "";
    try {
        response = intentAnswer(intent, lang).trim();
    } catch {
        response = "";
    }
    if (!response) {
        response = (intent.answer[lang] || intent.answer.en || intent.answer.ar || "").trim();
    }
    return response ? withLinks(response, intent, lang) : "";
}

/**
 * matchIntent already returns null below its threshold. The extra
 * check only applies when MATCH_THRESHOLD is a 0 to 1 confidence
 * value, so a score based threshold cannot reject good matches.
 */
function meetsThreshold(confidence: number): boolean {
    if (MATCH_THRESHOLD > 0 && MATCH_THRESHOLD <= 1) {
        return confidence >= MATCH_THRESHOLD;
    }
    return true;
}

// ------------------------------------------------------------------
// Read published answers from the shared database. Admin and chat
// endpoints can run in different workers with separate module caches.
// ------------------------------------------------------------------

interface ApprovedEntry {
    id: string;
    question: string;
    normalized: string;
    keywords: string[];
    answerEn: string;
    answerAr: string;
    lang: string;
    learningId: string;
    createdAt: Date;
}

function toApprovedEntry(row: {
    id: string;
    createdAt: Date;
    metadata: unknown;
}): ApprovedEntry {
    const meta = rowMeta(row.metadata);
    return {
        id: row.id,
        question: metaString(meta, "question"),
        normalized: metaString(meta, "normalized"),
        keywords: metaStringArray(meta, "keywords"),
        answerEn: metaString(meta, "answerEn"),
        answerAr: metaString(meta, "answerAr"),
        lang: metaString(meta, "lang"),
        learningId: metaString(meta, "learningId"),
        createdAt: row.createdAt,
    };
}

async function loadApprovedEntries(normalized: string): Promise<ApprovedEntry[]> {
    try {
        const rows = await prisma.activityLog.findMany({
            where: { category: KB_CATEGORY },
            orderBy: { createdAt: "desc" },
            take: 500,
            select: { id: true, createdAt: true, metadata: true },
        });
        // Keep exact answers reachable even beyond the similarity window.
        if (rows.length === 500) {
            const exact = await prisma.activityLog.findMany({
                where: { category: KB_CATEGORY, resourceId: resourceKey(normalized) },
                orderBy: { createdAt: "desc" },
                select: { id: true, createdAt: true, metadata: true },
            });
            const known = new Set(rows.map(row => row.id));
            rows.push(...exact.filter(row => !known.has(row.id)));
        }
        return rows
            .map(toApprovedEntry)
            .filter((entry) => entry.answerEn.trim() || entry.answerAr.trim());
    } catch (error) {
        console.error("[nexbot] loading approved entries failed:", error);
        return [];
    }
}

function approvedAnswer(entry: ApprovedEntry, lang: NexbotLang): string {
    const primary = lang === "ar" ? entry.answerAr : entry.answerEn;
    const fallback = lang === "ar" ? entry.answerEn : entry.answerAr;
    return (primary.trim() || fallback.trim()).slice(0, ANSWER_MAX);
}

function approvedToIntent(entry: ApprovedEntry): NexbotIntent {
    const keywords = [entry.question, ...cleanKeywords(entry.keywords)];
    return {
        id: `${APPROVED_ID_PREFIX}${entry.id}`,
        keywords: { en: keywords, ar: keywords },
        answer: { en: entry.answerEn, ar: entry.answerAr },
        suggestions: { en: [], ar: [] },
    };
}

async function matchApproved(
    message: string,
    normalized: string,
    lang: NexbotLang
): Promise<NexbotLocalResult | null> {
    const entries = await loadApprovedEntries(normalized);
    if (entries.length === 0) return null;

    const exact = entries.find(
        (entry) =>
            entry.normalized === normalized ||
            (entry.question && normalizeText(entry.question) === normalized)
    );
    if (exact) {
        const response = approvedAnswer(exact, lang);
        if (response) {
            return {
                response,
                source: "approved",
                intentId: `${APPROVED_ID_PREFIX}${exact.id}`,
                confidence: 1,
                suggestions: initialSuggestions(lang),
            };
        }
    }

    try {
        const match = matchIntent(message, entries.map(approvedToIntent));
        if (
            match &&
            match.intent.id.startsWith(APPROVED_ID_PREFIX) &&
            meetsThreshold(match.confidence)
        ) {
            const entryId = match.intent.id.slice(APPROVED_ID_PREFIX.length);
            const entry = entries.find((item) => item.id === entryId);
            const response = entry
                ? approvedAnswer(entry, lang)
                : answerForIntent(match.intent, lang);
            if (response) {
                return {
                    response,
                    source: "approved",
                    intentId: match.intent.id,
                    confidence: match.confidence,
                    suggestions: initialSuggestions(lang),
                };
            }
        }
    } catch (error) {
        console.error("[nexbot] approved matching failed:", error);
    }
    return null;
}

// ------------------------------------------------------------------
// Cached AI answers.
// ------------------------------------------------------------------

async function matchCache(
    normalized: string,
    lang: NexbotLang
): Promise<NexbotLocalResult | null> {
    try {
        const rows = await prisma.activityLog.findMany({
            where: {
                category: CACHE_CATEGORY,
                resourceId: resourceKey(`${normalized}|${lang}`),
            },
            orderBy: { createdAt: "desc" },
            take: 10,
            select: { metadata: true },
        });
        for (const row of rows) {
            const meta = rowMeta(row.metadata);
            if (metaString(meta, "normalized") !== normalized) continue;
            if (metaString(meta, "lang") !== lang) continue;
            const response = metaString(meta, "response").trim();
            if (!response) continue;
            return {
                response: response.slice(0, ANSWER_MAX),
                source: "cache",
                intentId: metaString(meta, "intentId") || "cache",
                confidence: 1,
                suggestions: initialSuggestions(lang),
            };
        }
    } catch (error) {
        console.error("[nexbot] cache lookup failed:", error);
    }
    return null;
}

export async function cacheAiAnswer(
    message: string,
    lang: NexbotLang,
    response: string
): Promise<void> {
    try {
        const normalized = normalizedQuestion(message);
        const answer = stripPii(response.trim()).slice(0, ANSWER_MAX);
        if (!normalized || answer.length < 20) return;
        const key = resourceKey(`${normalized}|${lang}`);
        const existing = await prisma.activityLog.findFirst({
            where: { category: CACHE_CATEGORY, resourceId: key },
            orderBy: { createdAt: "desc" },
            select: { id: true, metadata: true },
        });
        const metadata = {
            normalized,
            lang,
            response: answer,
            intentId: "ai",
        };
        if (existing && metaString(rowMeta(existing.metadata), "normalized") === normalized) {
            await prisma.activityLog.update({
                where: { id: existing.id },
                data: { metadata },
            });
            return;
        }
        await prisma.activityLog.create({
            data: {
                action: "cache",
                category: CACHE_CATEGORY,
                summary: "NexBot cached AI answer",
                resourceType: "nexbot-cache",
                resourceId: key,
                metadata,
            },
        });
    } catch (error) {
        console.error("[nexbot] caching AI answer failed:", error);
    }
}

// ------------------------------------------------------------------
// Dynamic answers from live database rows. Only real names and
// real suggested amounts are used; nothing is invented.
// ------------------------------------------------------------------

function containsAny(normalized: string, terms: string[]): boolean {
    return terms.some((term) => normalized.includes(term));
}

/**
 * Keyword lists are run through the same normalizeText as user
 * messages, so stemming, Arabic letter unification, and definite
 * article stripping apply to both sides equally.
 */
function normalizedTerms(terms: string[]): string[] {
    return [...new Set(terms.map((term) => normalizeText(term)).filter(Boolean))];
}

const SUBSCRIPTION_TERMS = normalizedTerms([
    "subscription", "subscriptions", "plan", "plans",
    "اشتراك", "الاشتراك", "اشتراكات", "باقة", "باقه", "باقات",
    "خطة", "خطه", "خطط",
]);
const PRICE_LIST_TERMS = normalizedTerms([
    "price", "prices", "cost", "list", "available", "what", "show",
    "سعر", "اسعار", "أسعار", "تكلفة", "تكلفه", "قائمة", "قائمه",
    "المتاحة", "المتاحه", "ما هي", "ايه", "إيه", "عرض",
]);
const SERVICE_TERMS = normalizedTerms(["service", "services", "خدمة", "خدمه", "خدمات"]);
const CATEGORY_TERMS = normalizedTerms([
    "category", "categories", "تصنيف", "تصنيفات", "فئة", "فئه",
    "فئات", "قسم", "اقسام", "أقسام",
]);

const SERVICE_PRICE_TERMS = normalizedTerms([
    "price", "prices", "cost", "list",
    "سعر", "اسعار", "أسعار", "قائمة", "قائمه",
]);

function formatAmount(amount: number): string {
    return amount.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

async function dynamicSubscriptionAnswer(
    lang: NexbotLang
): Promise<NexbotLocalResult | null> {
    try {
        const [services, plans] = await Promise.all([
            prisma.subscriptionService.findMany({
                where: { active: true },
                orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
                select: { key: true, nameEn: true, nameAr: true },
            }),
            prisma.subscriptionPlan.findMany({
                where: { active: true },
                orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
                select: {
                    serviceKey: true,
                    nameEn: true,
                    nameAr: true,
                    suggestedAmount: true,
                },
            }),
        ]);
        if (services.length === 0 && plans.length === 0) return null;

        const ar = lang === "ar";
        const serviceName = (key: string | null): string => {
            if (!key) return "";
            const service = services.find((item) => item.key === key);
            if (!service) return "";
            return ar ? service.nameAr || service.nameEn : service.nameEn || service.nameAr;
        };

        const lines: string[] = [
            ar
                ? "دي خدمات وخطط الاشتراك المتاحة حاليا عند نيكسيت:"
                : "Here are the NexIT subscription services and plans currently available:",
        ];
        if (services.length > 0) {
            lines.push("", ar ? "خدمات الاشتراك:" : "Subscription services:");
            for (const service of services) {
                const name = ar
                    ? service.nameAr || service.nameEn
                    : service.nameEn || service.nameAr;
                if (name) lines.push(`- ${name}`);
            }
        }
        if (plans.length > 0) {
            lines.push("", ar ? "الخطط:" : "Plans:");
            for (const plan of plans) {
                const name = ar
                    ? plan.nameAr || plan.nameEn
                    : plan.nameEn || plan.nameAr;
                if (!name) continue;
                const owner = serviceName(plan.serviceKey);
                let line = owner ? `- ${name} (${owner})` : `- ${name}`;
                if (plan.suggestedAmount !== null && plan.suggestedAmount !== undefined) {
                    line += ar
                        ? `: ${formatAmount(plan.suggestedAmount)} جنيه`
                        : `: ${formatAmount(plan.suggestedAmount)} EGP`;
                }
                lines.push(line);
            }
        }
        lines.push(
            "",
            ar
                ? "تقدر تشوف تفاصيل [خدمات الإدارة التقنية](/services/managed-it) أو [تطلب عرض سعر](/quotation/request) وهنرد عليك بالتفاصيل المناسبة لشركتك."
                : "You can see [Managed IT services](/services/managed-it) or [request a quotation](/quotation/request) and we will reply with the right details for your company."
        );
        return {
            response: lines.join("\n"),
            source: "local",
            intentId: "dynamic:subscription-plans",
            confidence: 0.9,
            suggestions: initialSuggestions(lang),
        };
    } catch (error) {
        console.error("[nexbot] dynamic subscription answer failed:", error);
        return null;
    }
}

async function dynamicCategoryAnswer(
    lang: NexbotLang
): Promise<NexbotLocalResult | null> {
    try {
        const categories = await prisma.category.findMany({
            orderBy: { nameEn: "asc" },
            select: { name: true, nameEn: true, nameAr: true },
        });
        const ar = lang === "ar";
        const names = categories
            .map((category) =>
                ar
                    ? category.nameAr || category.nameEn || category.name
                    : category.nameEn || category.nameAr || category.name
            )
            .filter((name) => name.trim().length > 0);
        if (names.length === 0) return null;
        const lines = [
            ar
                ? "دي تصنيفات المنتجات المتاحة في متجر نيكسيت:"
                : "Here are the product categories available in the NexIT store:",
            "",
            ...names.map((name) => `- ${name}`),
            "",
            ar
                ? "تقدر تتصفح المنتجات من [المتجر](/store)."
                : "You can browse the products in the [store](/store).",
        ];
        return {
            response: lines.join("\n"),
            source: "local",
            intentId: "dynamic:store-categories",
            confidence: 0.9,
            suggestions: initialSuggestions(lang),
        };
    } catch (error) {
        console.error("[nexbot] dynamic category answer failed:", error);
        return null;
    }
}

async function dynamicAnswer(
    normalized: string,
    lang: NexbotLang
): Promise<NexbotLocalResult | null> {
    const wantsPriceOrList = containsAny(normalized, PRICE_LIST_TERMS);
    const wantsSubscription =
        containsAny(normalized, SUBSCRIPTION_TERMS) ||
        (containsAny(normalized, SERVICE_TERMS) &&
            containsAny(normalized, SERVICE_PRICE_TERMS));
    if (wantsSubscription && (wantsPriceOrList || normalized.includes("subscription") || normalized.includes("اشتراك"))) {
        const result = await dynamicSubscriptionAnswer(lang);
        if (result) return result;
    }
    if (containsAny(normalized, CATEGORY_TERMS)) {
        return dynamicCategoryAnswer(lang);
    }
    return null;
}

// ------------------------------------------------------------------
// Approved knowledge and current local answers precede cached AI.
// ------------------------------------------------------------------


// Database steps must never hold a chat reply hostage: if the pool
// is slow or stale, local static answers still go out instantly.
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<null>((resolve) => {
                timer = setTimeout(() => resolve(null), ms);
            }),
        ]);
    } catch {
        return null;
    } finally {
        if (timer) clearTimeout(timer);
    }
}

export async function answerLocally(
    message: string,
    lang: NexbotLang,
    previousQuestions: readonly string[] = []
): Promise<NexbotLocalResult | null> {
    const trimmed = message.trim();
    if (!trimmed) return null;
    const normalized = normalizedQuestion(trimmed);
    if (!normalized) return null;

    const approved = await withTimeout(matchApproved(trimmed, normalized, lang), 2500);
    if (approved) return approved;

    const scoped = serviceQuestion(trimmed, previousQuestions);
    if (scoped) {
        return {
            response: answerForIntent(scoped, lang),
            source: "local",
            intentId: scoped.id,
            confidence: 1,
            suggestions: intentSuggestions(scoped, lang),
        };
    }

    const dynamic = await withTimeout(dynamicAnswer(normalized, lang), 3000);
    if (dynamic) return dynamic;

    try {
        const match = matchIntent(trimmed);
        if (match && meetsThreshold(match.confidence)) {
            const response = answerForIntent(match.intent, lang);
            if (response) {
                return {
                    response,
                    source: "local",
                    intentId: match.intent.id,
                    confidence: match.confidence,
                    suggestions: intentSuggestions(match.intent, lang),
                };
            }
        }
    } catch (error) {
        console.error("[nexbot] static intent matching failed:", error);
    }
    return previousQuestions.length ? null : withTimeout(matchCache(normalized, lang), 2500);
}

// ------------------------------------------------------------------
// Learning log and stats.
// ------------------------------------------------------------------

const GREETINGS = new Set(
    normalizedTerms([
        "hi", "hello", "hey", "hii", "good morning", "good evening",
        "السلام عليكم", "وعليكم السلام", "مرحبا", "اهلا", "أهلا",
        "اهلا وسهلا", "صباح الخير", "مساء الخير", "هاي", "سلام",
    ])
);

function isGreeting(normalized: string, intentId: string): boolean {
    if (GREETINGS.has(normalized)) return true;
    const id = intentId.toLowerCase();
    return id.includes("greeting") || id === "hello" || id === "hi";
}

export interface LogLearningInput {
    message: string;
    lang: NexbotLang;
    intentId?: string | null;
    confidence?: number | null;
    source: string;
}

export async function logLearningQuestion(
    input: LogLearningInput
): Promise<void> {
    try {
        const question = cleanQuestion(input.message);
        const normalized = normalizeText(question);
        const intentId = input.intentId ?? "";
        if (!normalized || normalized.length < 3) return;
        if (isGreeting(normalized, intentId)) return;

        const key = resourceKey(normalized);
        const candidates = await prisma.activityLog.findMany({
            where: { category: LEARNING_CATEGORY, resourceId: key },
            orderBy: { createdAt: "desc" },
            take: 20,
            select: { id: true, metadata: true },
        });
        for (const candidate of candidates) {
            const meta = rowMeta(candidate.metadata);
            if (metaString(meta, "normalized") !== normalized) continue;
            if (metaString(meta, "status") !== "pending") continue;
            const count = Math.max(1, Math.floor(metaNumber(meta, "count") || 1));
            await prisma.activityLog.updateMany({
                where: { id: candidate.id, category: LEARNING_CATEGORY, metadata: { path: "$.status", equals: "pending" } },
                data: {
                    metadata: {
                        question: metaString(meta, "question") || question,
                        normalized,
                        lang: metaString(meta, "lang") || input.lang,
                        intentId: metaString(meta, "intentId") || intentId,
                        confidence:
                            typeof input.confidence === "number"
                                ? input.confidence
                                : metaNumber(meta, "confidence"),
                        source: input.source.slice(0, 40),
                        status: "pending",
                        answerEn: metaString(meta, "answerEn"),
                        answerAr: metaString(meta, "answerAr"),
                        keywords: metaStringArray(meta, "keywords"),
                        count: count + 1,
                    },
                },
            });
            return;
        }

        await prisma.activityLog.create({
            data: {
                action: "question",
                category: LEARNING_CATEGORY,
                summary: "NexBot learning question",
                resourceType: "nexbot-learning",
                resourceId: key,
                metadata: {
                    question,
                    normalized,
                    lang: input.lang,
                    intentId,
                    confidence:
                        typeof input.confidence === "number" &&
                        Number.isFinite(input.confidence)
                            ? input.confidence
                            : 0,
                    source: input.source.slice(0, 40),
                    status: "pending",
                    answerEn: "",
                    answerAr: "",
                    keywords: [],
                    count: 1,
                },
            },
        });
    } catch (error) {
        console.error("[nexbot] logging learning question failed:", error);
    }
}

export async function recordNexbotStat(
    source: NexbotStatSource,
    intentId: string | null | undefined,
    lang: NexbotLang
): Promise<void> {
    try {
        const known: NexbotStatSource[] = [
            "local", "cache", "approved", "ai", "unknown",
        ];
        const action = known.includes(source) ? source : "unknown";
        await prisma.activityLog.create({
            data: {
                action,
                category: STATS_CATEGORY,
                summary: `NexBot answer source: ${action}`,
                resourceType: "nexbot-stats",
                metadata: {
                    intentId: (intentId ?? "").slice(0, 120),
                    lang,
                },
            },
        });
    } catch (error) {
        console.error("[nexbot] recording stat failed:", error);
    }
}

// ------------------------------------------------------------------
// Admin data and mutations.
// ------------------------------------------------------------------

function emptyStats(): NexbotStats {
    return {
        local: 0, cache: 0, approved: 0, ai: 0, unknown: 0,
        total: 0, localRatio: 0,
    };
}

export async function getNexbotAdminData(): Promise<NexbotAdminData> {
    const stats = emptyStats();
    let pending: NexbotPendingItem[] = [];
    let approved: NexbotApprovedItem[] = [];
    try {
        const grouped = await prisma.activityLog.groupBy({
            by: ["action"],
            where: { category: STATS_CATEGORY },
            _count: { _all: true },
        });
        for (const row of grouped) {
            const count = row._count._all;
            if (row.action === "local") stats.local = count;
            else if (row.action === "cache") stats.cache = count;
            else if (row.action === "approved") stats.approved = count;
            else if (row.action === "ai") stats.ai = count;
            else if (row.action === "unknown") stats.unknown = count;
        }
        stats.total =
            stats.local + stats.cache + stats.approved + stats.ai + stats.unknown;
        stats.localRatio =
            stats.total > 0
                ? Math.round(
                      ((stats.local + stats.cache + stats.approved) / stats.total) *
                          10000
                  ) / 10000
                : 0;
    } catch (error) {
        console.error("[nexbot] loading stats failed:", error);
    }

    try {
        const rows = await prisma.activityLog.findMany({
            where: { category: LEARNING_CATEGORY },
            orderBy: { createdAt: "desc" },
            take: 500,
            select: { id: true, createdAt: true, metadata: true },
        });
        pending = rows
            .map((row) => {
                const meta = rowMeta(row.metadata);
                return {
                    id: row.id,
                    question: metaString(meta, "question"),
                    normalized: metaString(meta, "normalized"),
                    lang: metaString(meta, "lang"),
                    intentId: metaString(meta, "intentId"),
                    confidence: metaNumber(meta, "confidence"),
                    source: metaString(meta, "source"),
                    status: metaString(meta, "status") || "pending",
                    answerEn: metaString(meta, "answerEn"),
                    answerAr: metaString(meta, "answerAr"),
                    keywords: metaStringArray(meta, "keywords"),
                    count: Math.max(1, Math.floor(metaNumber(meta, "count") || 1)),
                    createdAt: row.createdAt.toISOString(),
                };
            })
            .filter((item) => item.status === "pending" && item.question)
            .slice(0, 100);
    } catch (error) {
        console.error("[nexbot] loading pending questions failed:", error);
    }

    try {
        const rows = await prisma.activityLog.findMany({
            where: { category: KB_CATEGORY },
            orderBy: { createdAt: "desc" },
            take: 200,
            select: { id: true, createdAt: true, metadata: true },
        });
        approved = rows.map((row) => {
            const entry = toApprovedEntry(row);
            return {
                id: entry.id,
                question: entry.question,
                normalized: entry.normalized,
                keywords: entry.keywords,
                answerEn: entry.answerEn,
                answerAr: entry.answerAr,
                lang: entry.lang,
                learningId: entry.learningId,
                createdAt: entry.createdAt.toISOString(),
            };
        });
    } catch (error) {
        console.error("[nexbot] loading approved list failed:", error);
    }

    return { stats, pending, approved };
}

export interface ApproveLearningInput {
    answerEn: string;
    answerAr: string;
    keywords: string[];
}

export async function approveLearning(
    id: string,
    input: ApproveLearningInput
): Promise<NexbotMutationResult> {
    try {
        const row = await prisma.activityLog.findFirst({
            where: { id, category: LEARNING_CATEGORY },
            select: { id: true, metadata: true },
        });
        if (!row) return { ok: false, reason: "not-found" };
        const meta = rowMeta(row.metadata);
        if (metaString(meta, "status") === "approved") {
            return { ok: false, reason: "already-approved" };
        }
        const question = metaString(meta, "question");
        const normalized =
            metaString(meta, "normalized") || normalizeText(question);
        const answerEn = input.answerEn.trim().slice(0, ANSWER_MAX);
        const answerAr = input.answerAr.trim().slice(0, ANSWER_MAX);
        const keywords = cleanKeywords(input.keywords);
        const lang = metaString(meta, "lang") || "en";

        // Claim once, and publish only if the pending row is still current.
        return await prisma.$transaction(async (tx): Promise<NexbotMutationResult> => {
            const claim = await tx.activityLog.updateMany({
                where: { id: row.id, category: LEARNING_CATEGORY, metadata: { path: "$.status", equals: "pending" } },
                data: {
                    metadata: {
                        question,
                        normalized,
                        lang,
                        intentId: metaString(meta, "intentId"),
                        confidence: metaNumber(meta, "confidence"),
                        source: metaString(meta, "source"),
                        status: "approved",
                        answerEn,
                        answerAr,
                        keywords,
                        count: Math.max(1, Math.floor(metaNumber(meta, "count") || 1)),
                    },
                },
            });
            if (!claim.count) return { ok: false, reason: "already-approved" };
            await tx.activityLog.create({
                data: {
                    action: "approved",
                    category: KB_CATEGORY,
                    summary: "NexBot approved knowledge entry",
                    resourceType: "nexbot-kb",
                    resourceId: resourceKey(normalized),
                    metadata: {
                        question,
                        normalized,
                        keywords,
                        answerEn,
                        answerAr,
                        lang,
                        learningId: row.id,
                    },
                },
            });
            return { ok: true };
        });
    } catch (error) {
        console.error("[nexbot] approving learning entry failed:", error);
        return { ok: false, reason: "error" };
    }
}

export async function dismissLearning(
    id: string
): Promise<NexbotMutationResult> {
    try {
        const row = await prisma.activityLog.findFirst({
            where: { id, category: LEARNING_CATEGORY },
            select: { id: true, metadata: true },
        });
        if (!row) return { ok: false, reason: "not-found" };
        const meta = rowMeta(row.metadata);
        const dismissed = await prisma.activityLog.updateMany({
            where: { id: row.id, category: LEARNING_CATEGORY, metadata: { path: "$.status", equals: "pending" } },
            data: {
                metadata: {
                    question: metaString(meta, "question"),
                    normalized: metaString(meta, "normalized"),
                    lang: metaString(meta, "lang"),
                    intentId: metaString(meta, "intentId"),
                    confidence: metaNumber(meta, "confidence"),
                    source: metaString(meta, "source"),
                    status: "dismissed",
                    answerEn: metaString(meta, "answerEn"),
                    answerAr: metaString(meta, "answerAr"),
                    keywords: metaStringArray(meta, "keywords"),
                    count: Math.max(1, Math.floor(metaNumber(meta, "count") || 1)),
                },
            },
        });
        if (!dismissed.count) return { ok: false, reason: "already-approved" };
        return { ok: true };
    } catch (error) {
        console.error("[nexbot] dismissing learning entry failed:", error);
        return { ok: false, reason: "error" };
    }
}

export async function deleteApproved(
    id: string
): Promise<NexbotMutationResult> {
    try {
        const row = await prisma.activityLog.findFirst({
            where: { id, category: KB_CATEGORY },
            select: { id: true },
        });
        if (!row) return { ok: false, reason: "not-found" };
        await prisma.activityLog.delete({ where: { id: row.id } });
        return { ok: true };
    } catch (error) {
        console.error("[nexbot] deleting approved entry failed:", error);
        return { ok: false, reason: "error" };
    }
}
