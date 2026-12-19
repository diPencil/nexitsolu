import { CUSTOMER_SERVICES } from "./nexbot-customer"
import { NEXBOT_INTENTS, type NexbotIntent, type NexbotLang } from "./nexbot-kb"
import { matchIntent, normalizeText } from "./nexbot-matcher"

const byId = new Map(NEXBOT_INTENTS.map(intent => [intent.id, intent]))
const requests = {
    price: ["بكام", "بكام ده", "السعر", "سعره", "تكلفة", "تكلفته", "السعر كام", "كام التكلفة", "يتكلف كام", "هتكلف كام", "هيكلف كام", "الاسعار", "والسعر", "وتكلفته", "سعر", "تكلفه كام", "كام سعره", "هتتكلف كام", "والتكلفة", "price", "how much", "how much is it", "how much does it cost", "what does it cost", "cost", "pricing", "what about the price"],
    timeline: ["المدة", "والمدة", "التسليم", "تسليم امتى", "بياخد وقت قد ايه", "بياخد قد ايه", "هياخد وقت اد ايه", "هياخد وقت قد ايه", "هياخد اد ايه", "هياخد قد ايه", "هتخلص امتى", "هيخلص امتى", "بيخلص في كام يوم", "مدة التنفيذ", "مدة", "كام يوم", "how long", "how long does it take", "how long will it take", "delivery time", "timeline", "when will it be ready"],
    process: ["ازاي ابدا", "ابدا ازاي", "ابدأ منين", "الخطوات", "ايه الخطوات", "محتاجين مني ايه", "ايه المطلوب مني", "اطلبه ازاي", "اعمل ايه عشان ابدا", "how do i start", "how to start", "what do you need from me", "next steps", "how do we start"],
    includes: ["بيشمل ايه", "هستلم ايه", "ايه المميزات", "what is included", "what does it include", "what do i get"],
    after: ["بعد التسليم", "والدعم", "في دعم بعد التسليم", "فيه دعم بعد التسليم", "after delivery", "what about support", "support after delivery"],
}
type Request = keyof typeof requests
const phrases = new Map<string, Request>()
for (const key of Object.keys(requests) as Request[]) {
    for (const phrase of requests[key]) phrases.set(normalizeText(phrase), key)
}
const qualifiers = [...phrases].sort(([a], [b]) => b.length - a.length)

function followUp(text: string) {
    return phrases.get(text.replace(/^(?:(?:طب|طيب|تمام|ممكن|لو سمحت|and|ok|please) )+/, ""))
}

function topicId(intent: NexbotIntent): string | null {
    if (intent.id.startsWith("service-")) return "deep-" + intent.id.slice(8)
    if (intent.id.startsWith("category-")) return "deep-" + intent.id
    const topic = intent.id.replace(/-(price|process|timeline|includes|after|who)$/, "")
    return CUSTOMER_SERVICES.has(topic) || topic.startsWith("deep-") ? topic : null
}

function reply(topic: string, kind: Request) {
    const service = CUSTOMER_SERVICES.get(topic) ?? topic
    return byId.get(`${topic}-${kind}`) ?? byId.get(`${service}-${kind}`) ?? null
}

const prompts: Record<Request, Record<NexbotLang, string>> = {
    includes: { ar: "الخدمة بتشمل إيه؟", en: "What's included?" },
    price: { ar: "التكلفة", en: "Pricing" },
    timeline: { ar: "مدة التنفيذ", en: "Timeline" },
    process: { ar: "خطوات التنفيذ", en: "How it works" },
    after: { ar: "بعد التسليم", en: "After delivery" },
}

// Send a full service-specific question even when a chip has a short label.
export function serviceSuggestions(intent: NexbotIntent, lang: NexbotLang) {
    const topic = topicId(intent)
    if (!topic?.startsWith("deep-")) return []
    return (Object.keys(prompts) as Request[]).flatMap(kind => {
        const next = reply(topic, kind)
        if (!next || next.id === intent.id) return []
        return [{ label: prompts[kind][lang], message: next.keywords[lang][0] }]
    })
}

function subject(message: string) {
    const match = matchIntent(message)
    if (!match || match.score < 3) return null
    return topicId(match.intent)
}

// Only use a recent user turn to select an existing public answer. Stop at a
// topic change. Neither assistant text nor client-supplied IDs are trusted.
export function serviceQuestion(message: string, previous: readonly string[]): NexbotIntent | null {
    const text = normalizeText(message)
    const kind = followUp(text)
    if (kind) {
        for (let i = previous.length - 1; i >= 0; i--) {
            const prior = previous[i]
            if (followUp(normalizeText(prior))) continue
            const topic = subject(prior)
            if (topic) return reply(topic, kind)
            break
        }
        const defaults = {
            price: "price-general", timeline: "x-generic-timeline", process: "order-service",
            after: "x-generic-after-delivery", includes: "services-list",
        }
        return byId.get(defaults[kind]) ?? null
    }
    // Resolve a short qualifier around a longer request, e.g. "بكام الويب سايت".
    const padded = ` ${text} `
    const qualifier = qualifiers.find(([term]) => padded.includes(` ${term} `))
    if (!qualifier) return null
    const match = matchIntent(message)
    if (!match || match.score < 3) return null
    const topic = topicId(match.intent)
    if (topic && match.intent.id.startsWith(topic + "-") &&
        [...match.intent.keywords.en, ...match.intent.keywords.ar].some(keyword => normalizeText(keyword) === text)) {
        return match.intent
    }
    return topic ? reply(topic, qualifier[1]) : null
}

