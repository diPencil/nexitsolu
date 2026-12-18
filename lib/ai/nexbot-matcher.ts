/**
 * NexBot intent matcher. Pure functions, no database, no I/O.
 *
 * Scoring, per intent, over its English and Arabic keywords combined
 * (users mix languages, for example "عايز نظام ERP"):
 * - A normalized keyword phrase found verbatim in the message is the
 *   strongest signal, weighted by its token count.
 * - Otherwise token overlap counts, weighted by coverage, so word
 *   order variations still match.
 * - Fuzzy token matches (Levenshtein distance 1 on longer tokens, or
 *   a shared prefix) count for less.
 * The best keyword carries the score, with a small bonus for other
 * keywords that also hit. Confidence is the score squashed to 0..1,
 * with a penalty when the runner up is essentially tied on a weak
 * single token match, because that is genuinely ambiguous.
 * Intent order is the tie break priority: NEXBOT_INTENTS lists manual
 * FAQ first, then service details, then categories.
 */

import { NEXBOT_INTENTS } from "./nexbot-kb"
import type { NexbotIntent, NexbotLang } from "./nexbot-kb"

export const MATCH_THRESHOLD = 0.45

export interface NexbotMatch {
    intent: NexbotIntent
    confidence: number
    score: number
}

/** Light English suffix stemming, applied in passes: hostings, hosting, host. */
function stemEnglish(token: string): string {
    let result = token
    for (let pass = 0; pass < 3; pass++) {
        if (result.length > 4 && result.endsWith("ies")) {
            result = `${result.slice(0, -3)}y`
        } else if (result.length > 5 && result.endsWith("ing")) {
            result = result.slice(0, -3)
        } else if (result.length > 4 && result.endsWith("ed")) {
            result = result.slice(0, -2)
        } else if (result.length > 4 && /(?:s|x|z|ch|sh)es$/.test(result)) {
            result = result.slice(0, -2)
        } else if (result.length > 3 && result.endsWith("s") && !result.endsWith("ss")) {
            result = result.slice(0, -1)
        } else if (result.length > 4 && result.endsWith("e")) {
            result = result.slice(0, -1)
        } else {
            break
        }
    }
    return result
}

function normalizeToken(token: string): string {
    if (/^[a-z]+$/.test(token)) return stemEnglish(token)
    // Strip the Arabic definite article so الاستضافة matches استضافة.
    if (token.length > 3 && token.startsWith("ال")) return token.slice(2)
    return token
}

/**
 * Normalize a message or keyword for matching: lowercase, strip
 * Arabic diacritics and tatweel, unify ة/ه, ى/ي, إأآ/ا, ؤ/و, ئ/ي,
 * drop punctuation, collapse spaces, strip leading ال from Arabic
 * tokens longer than 3 characters, and lightly stem English tokens.
 */
export function normalizeText(value: string): string {
    const cleaned = value
        .toLowerCase()
        .replace(/[ً-ٰٟـ]/g, "")
        .replace(/ة/g, "ه")
        .replace(/ى/g, "ي")
        .replace(/[إأآ]/g, "ا")
        .replace(/ؤ/g, "و")
        .replace(/ئ/g, "ي")
        .replace(/[؟،؛٪]/g, " ")
        .replace(/[^a-z0-9؀-ۿ]+/g, " ")
        .trim()
    if (!cleaned) return ""
    return cleaned.split(/\s+/).map(normalizeToken).join(" ")
}

/** Detect reply language from the Arabic share of the letters typed. */
export function detectLang(message: string, fallback: NexbotLang): NexbotLang {
    const arabic = (message.match(/[؀-ۿ]/g) ?? []).length
    const latin = (message.match(/[a-zA-Z]/g) ?? []).length
    if (arabic === 0 && latin === 0) return fallback
    if (arabic === 0) return "en"
    return arabic / (arabic + latin) >= 0.2 ? "ar" : "en"
}

function levenshtein(a: string, b: string): number {
    if (Math.abs(a.length - b.length) > 1) return 2
    let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
        const current = [i]
        for (let j = 1; j <= b.length; j++) {
            current[j] = Math.min(
                previous[j] + 1,
                current[j - 1] + 1,
                previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            )
        }
        previous = current
    }
    return previous[b.length]
}

function fuzzyTokenMatch(keywordToken: string, messageTokens: string[]): boolean {
    for (const token of messageTokens) {
        if (token === keywordToken) continue
        const shorter = Math.min(token.length, keywordToken.length)
        if (shorter >= 4 && (token.startsWith(keywordToken) || keywordToken.startsWith(token))) {
            return true
        }
        if (keywordToken.length >= 5 && token.length >= 4 && levenshtein(keywordToken, token) <= 1) {
            return true
        }
    }
    return false
}

const keywordCache = new WeakMap<NexbotIntent, string[]>()

function normalizedKeywords(intent: NexbotIntent): string[] {
    const cached = keywordCache.get(intent)
    if (cached) return cached
    const keywords = [...new Set(
        [...intent.keywords.en, ...intent.keywords.ar].map(normalizeText).filter(Boolean)
    )]
    keywordCache.set(intent, keywords)
    return keywords
}

function scoreIntent(
    intent: NexbotIntent,
    normalizedMessage: string,
    messageTokens: string[]
): number {
    const padded = ` ${normalizedMessage} `
    const tokenSet = new Set(messageTokens)
    let best = 0
    let extraHits = 0

    for (const keyword of normalizedKeywords(intent)) {
        const keywordTokens = keyword.split(" ")
        let value = 0
        if (padded.includes(` ${keyword} `)) {
            // Verbatim phrase: 3 for one token, +1 per extra token.
            value = 2 + keywordTokens.length
            if (keyword === normalizedMessage) value += 1
        } else {
            let exact = 0
            let fuzzy = 0
            for (const token of keywordTokens) {
                if (tokenSet.has(token)) exact++
                else if (fuzzyTokenMatch(token, messageTokens)) fuzzy++
            }
            if (exact > 0) {
                // All tokens present but reordered still scores well;
                // partial coverage of a long phrase scores little.
                value = ((exact + fuzzy * 0.5) / keywordTokens.length) * 2.4
            } else if (fuzzy > 0) {
                value = (fuzzy / keywordTokens.length) * 1.1
            }
        }
        if (value > best) {
            if (best > 0) extraHits++
            best = value
        } else if (value > 0) {
            extraHits++
        }
    }

    return best + Math.min(extraHits, 5) * 0.12
}

/**
 * Match a user message to the best intent, or null when nothing is
 * confident enough. Extra intents (for example admin approved
 * answers adapted to NexbotIntent) are scored first, so they win
 * ties against the built in knowledge base.
 */
export function matchIntent(
    message: string,
    extraIntents: NexbotIntent[] = []
): NexbotMatch | null {
    const normalizedMessage = normalizeText(message)
    if (!normalizedMessage) return null
    const messageTokens = normalizedMessage.split(" ")

    let best: { intent: NexbotIntent; score: number } | null = null
    let secondScore = 0
    for (const [index, intent] of [...extraIntents, ...NEXBOT_INTENTS].entries()) {
        // Extra intents get a small priority bonus so an approved
        // answer beats a built in intent on an otherwise equal hit.
        const bonus = index < extraIntents.length ? 0.5 : 0
        const score = scoreIntent(intent, normalizedMessage, messageTokens) + bonus
        if (!best || score > best.score) {
            secondScore = best?.score ?? 0
            best = { intent, score }
        } else if (score > secondScore) {
            secondScore = score
        }
    }
    if (!best || best.score <= 0) return null

    let confidence = best.score / (best.score + 2.2)
    // A weak match (no exact keyword hit) tied with another intent is
    // ambiguous: refuse it rather than guess. Exact keyword ties keep
    // list order priority, which is manual FAQ, detail, then category.
    if (secondScore > 0 && best.score - secondScore < 0.25 && best.score < 3) {
        confidence *= 0.72
    }
    if (confidence < MATCH_THRESHOLD) return null
    return { intent: best.intent, confidence, score: best.score }
}
