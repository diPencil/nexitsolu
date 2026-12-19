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

interface PreparedKeyword {
    phrase: string
    tokens: string[]
}

const keywordCache = new WeakMap<NexbotIntent, PreparedKeyword[]>()

function preparedKeywords(intent: NexbotIntent): PreparedKeyword[] {
    const cached = keywordCache.get(intent)
    if (cached) return cached
    const phrases = [...new Set(
        [...intent.keywords.en, ...intent.keywords.ar].map(normalizeText).filter(Boolean)
    )]
    const prepared = phrases.map((phrase) => ({ phrase, tokens: phrase.split(" ") }))
    keywordCache.set(intent, prepared)
    return prepared
}

/**
 * Inverted token index over the built in knowledge base, built once.
 * With hundreds of intents, scoring every intent per message is
 * wasteful: only intents sharing an exact token with the message, or
 * a token that could fuzzy match one, can score above zero.
 */
let tokenIndex: Map<string, number[]> | null = null
let prefixIndex: Map<string, string[]> | null = null
const exactIndex = new Map<string, NexbotIntent>()

function buildIndexes(): void {
    tokenIndex = new Map()
    prefixIndex = new Map()
    NEXBOT_INTENTS.forEach((intent, index) => {
        const seen = new Set<string>()
        for (const keyword of preparedKeywords(intent)) {
            if (!exactIndex.has(keyword.phrase)) exactIndex.set(keyword.phrase, intent)
            for (const token of keyword.tokens) {
                if (seen.has(token)) continue
                seen.add(token)
                const list = tokenIndex!.get(token)
                if (list) list.push(index)
                else tokenIndex!.set(token, [index])
            }
        }
    })
    for (const token of tokenIndex.keys()) {
        if (token.length < 4) continue
        const prefix = token.slice(0, 3)
        const list = prefixIndex.get(prefix)
        if (list) list.push(token)
        else prefixIndex.set(prefix, [token])
    }
}

function candidateIndexes(messageTokens: string[]): Set<number> {
    if (!tokenIndex || !prefixIndex) buildIndexes()
    const candidates = new Set<number>()
    for (const token of messageTokens) {
        for (const index of tokenIndex!.get(token) ?? []) candidates.add(index)
        if (token.length < 4) continue
        // Fuzzy candidates: keyword tokens sharing a 3 character
        // prefix (prefix match or edit distance 1 keeps a long
        // common prefix in practice for the words customers type).
        for (const keywordToken of prefixIndex!.get(token.slice(0, 3)) ?? []) {
            if (Math.abs(keywordToken.length - token.length) > 2 && !keywordToken.startsWith(token) && !token.startsWith(keywordToken)) continue
            if (fuzzyTokenMatch(keywordToken, [token])) {
                for (const index of tokenIndex!.get(keywordToken) ?? []) candidates.add(index)
            }
        }
    }
    return candidates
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

    for (const { phrase: keyword, tokens: keywordTokens } of preparedKeywords(intent)) {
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

const filler = new Set(normalizeText(
    "how what can could do does is are you i we to for the a an my your me please " +
    "هل انا عايز محتاج لو سمحت ممكن عندكم عندي ايه ازاي طب طيب عن في من علي"
).split(" "))
const genericTerms = new Set(normalizeText(
    "price cost quotation service support pricing سعر اسعار بكام خدمه خدمات دعم تكلفه عرض"
).split(" "))

// A lone shared word such as "price" must not override an unrelated FAQ.
// An admin can supply a complete alias or multiple independent keywords.
function approvedEvidence(intent: NexbotIntent, message: string, tokens: Set<string>): number {
    const hits = new Set<string>()
    for (const { phrase, tokens: words } of preparedKeywords(intent)) {
        const meaningful = words.filter(word => !filler.has(word))
        if (!meaningful.length || !meaningful.every(word => tokens.has(word))) continue
        if (phrase === message && meaningful.some(word => !genericTerms.has(word))) {
            return Number.POSITIVE_INFINITY
        }
        for (const word of meaningful) hits.add(word)
    }
    if (![...hits].some(word => !genericTerms.has(word))) return 0
    return hits.size >= 2 && hits.size * 2 >= tokens.size ? hits.size : 0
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
    if (!tokenIndex) buildIndexes()
    const exact = exactIndex.get(normalizedMessage)
    if (exact && extraIntents.length === 0) {
        const score = 3 + messageTokens.length
        return { intent: exact, confidence: score / (score + 2.2), score }
    }

    let best: { intent: NexbotIntent; score: number } | null = null
    let secondScore = 0
    const candidates = candidateIndexes(messageTokens)
    const significant = new Set(messageTokens.filter(token => !filler.has(token)))
    const approved = extraIntents.map(intent => ({
        intent, evidence: approvedEvidence(intent, normalizedMessage, significant),
    })).filter(candidate => candidate.evidence > 0)
        .sort((a, b) => b.evidence - a.evidence)
    // If two approved entries claim the same alias, defer to the catalog.
    const winner = approved[0]?.evidence > (approved[1]?.evidence ?? 0) ? approved[0] : null
    if (winner && winner.evidence === Number.POSITIVE_INFINITY) {
        return { intent: winner.intent, score: 3 + messageTokens.length, confidence: 1 }
    }
    const ordered: { intent: NexbotIntent; bonus: number }[] = [
        ...(winner ? [{ intent: winner.intent, bonus: 0.5 }] : []),
        ...NEXBOT_INTENTS.flatMap((intent, index) =>
            candidates.has(index) ? [{ intent, bonus: 0 }] : []
        ),
    ]
    for (const { intent, bonus } of ordered) {
        // Extra intents get a small priority bonus so an approved
        // answer beats a built in intent on an otherwise equal hit.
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
