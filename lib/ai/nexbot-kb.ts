/**
 * NexBot local knowledge base.
 *
 * Intents are built from three sources:
 * 1. Generated category intents from SERVICE_CATEGORIES (6).
 * 2. Generated detail intents from the catalog details (31).
 * 3. Hand written FAQ intents with verified company facts only.
 *
 * No invented prices, hours, statistics or claims. Hosting plans and
 * pricing live on the hosting page or come from a quotation request.
 * Order matters for matcher tie breaks: manual FAQ first (most
 * specific phrasing), then service details, then categories.
 */

import { SERVICE_CATEGORIES } from "../shared/service-catalog"
import { CUSTOMER_INTENTS } from "./nexbot-customer"
import {
    NEXBOT_DEEP_CATEGORY_INTENTS,
    NEXBOT_DEEP_SERVICE_INTENTS,
    NEXBOT_EXPANDED_MANUAL_INTENTS,
} from "./nexbot-kb-expanded"
import type { ServiceCategory, ServiceDetail } from "../shared/service-catalog"
import enLocale from "../../locales/en.json"
import arLocale from "../../locales/ar.json"

export type NexbotLang = "en" | "ar"

export interface NexbotSuggestion {
    label: string
    message: string
}

export interface NexbotLink {
    labelEn: string
    labelAr: string
    href: string
}

export interface NexbotIntent {
    id: string
    keywords: { en: string[]; ar: string[] }
    answer: { en: string; ar: string }
    suggestions: { en: NexbotSuggestion[]; ar: NexbotSuggestion[] }
    links?: NexbotLink[]
}

type LocaleTree = { [key: string]: string | LocaleTree }

const EN_LOCALE = enLocale as unknown as LocaleTree
const AR_LOCALE = arLocale as unknown as LocaleTree

/** Resolve a dotted locale key to a string, or null when missing. */
function resolveKey(tree: LocaleTree, key: string): string | null {
    let node: string | LocaleTree = tree
    for (const part of key.split(".")) {
        if (typeof node !== "object" || !(part in node)) return null
        node = node[part]
    }
    return typeof node === "string" && node.trim() ? node : null
}

function labelEn(key: string, fallback: string): string {
    return resolveKey(EN_LOCALE, key) ?? fallback
}

function labelAr(key: string, fallback: string): string {
    return resolveKey(AR_LOCALE, key) ?? fallback
}

function unique(values: string[]): string[] {
    return [...new Set(values.map((v) => v.trim()).filter(Boolean))]
}

/* ------------------------------------------------------------------ */
/* Shared suggestion chips. Every message is phrased so it matches    */
/* an intent in this file on its own.                                 */
/* ------------------------------------------------------------------ */

const CHIP = {
    en: {
        services: { label: "Our services", message: "What services do you offer?" },
        order: { label: "Order a service", message: "How do I order a service?" },
        hosting: { label: "Hosting and VPS", message: "Tell me about hosting and VPS" },
        managedIt: { label: "Managed IT", message: "How does managed IT work?" },
        software: { label: "Software and ERP", message: "Tell me about software development" },
        store: { label: "Store", message: "How do I order from the store?" },
        subscription: { label: "Subscriptions", message: "How do subscriptions work?" },
        contact: { label: "Contact us", message: "How can I contact you?" },
        price: { label: "Get a price", message: "How do I get a price quotation?" },
        consultation: { label: "Free consultation", message: "How do I book a free consultation?" },
        payment: { label: "Payment methods", message: "What payment methods do you accept?" },
        support: { label: "Technical support", message: "How do I get technical support?" },
    },
    ar: {
        services: { label: "خدماتنا", message: "ايه الخدمات اللي بتقدموها؟" },
        order: { label: "طلب خدمة", message: "ازاي اطلب خدمة؟" },
        hosting: { label: "الاستضافة والخوادم", message: "عايز اعرف عن الاستضافة والخوادم" },
        managedIt: { label: "إدارة تقنية المعلومات", message: "ازاي بتشتغل إدارة تكنولوجيا المعلومات؟" },
        software: { label: "البرمجيات و ERP", message: "عايز اعرف عن تطوير البرمجيات" },
        store: { label: "المتجر", message: "ازاي اطلب من المتجر؟" },
        subscription: { label: "الاشتراكات", message: "ازاي الاشتراكات بتشتغل؟" },
        contact: { label: "تواصل معنا", message: "ازاي اتواصل معاكم؟" },
        price: { label: "معرفة السعر", message: "ازاي اعرف سعر خدمة؟" },
        consultation: { label: "استشارة مجانية", message: "ازاي احجز استشارة مجانية؟" },
        payment: { label: "طرق الدفع", message: "ايه طرق الدفع المتاحة؟" },
        support: { label: "الدعم الفني", message: "ازاي احصل على دعم فني؟" },
    },
} satisfies Record<NexbotLang, Record<string, NexbotSuggestion>>

type ChipKey = keyof (typeof CHIP)["en"]

function chips(lang: NexbotLang, keys: ChipKey[]): NexbotSuggestion[] {
    return keys.map((key) => CHIP[lang][key])
}

export const NEXBOT_INITIAL_SUGGESTIONS: Record<NexbotLang, NexbotSuggestion[]> = {
    en: chips("en", ["services", "order", "hosting", "managedIt", "software", "store", "subscription", "contact"]),
    ar: chips("ar", ["services", "order", "hosting", "managedIt", "software", "store", "subscription", "contact"]),
}

/* ------------------------------------------------------------------ */
/* Hand synonyms per category slug. Bare words that belong to one     */
/* detail service live on that detail, not on the category, so a      */
/* specific word never ties between a detail and its category.        */
/* ------------------------------------------------------------------ */

const CATEGORY_SYNONYMS: Record<string, { en: string[]; ar: string[] }> = {
    digital: {
        en: ["digital", "design", "branding", "creative services"],
        ar: ["تصميم", "تسويق", "براندنج", "محتوى رقمي", "خدمات رقمية"],
    },
    hardware: {
        en: ["hardware", "equipment", "devices", "it infrastructure", "supply hardware"],
        ar: ["اجهزة", "هاردوير", "معدات", "بنية تحتية", "توريد اجهزة"],
    },
    "hosting-vps": {
        en: ["hosting", "web hosting", "server hosting", "cloud"],
        ar: ["استضافة", "استضافة مواقع", "هوستنج"],
    },
    "it-accelerators": {
        en: ["accelerators", "automation", "ai solutions", "digital transformation"],
        ar: ["مسرعات", "اتمتة", "تحول رقمي", "حلول ذكية"],
    },
    software: {
        en: ["software", "software solutions", "business systems", "programming"],
        ar: ["برمجيات", "برمجة", "سوفت وير", "انظمة اعمال"],
    },
    "managed-it": {
        en: ["managed it", "it department", "it management"],
        ar: ["قسم تقنية المعلومات", "ادارة تقنية المعلومات", "تشغيل تقنية المعلومات"],
    },
}

const DETAIL_SYNONYMS: Record<string, { en: string[]; ar: string[] }> = {
    "digital/graphic-design": {
        en: ["logo", "brand identity", "visual identity", "graphic design"],
        ar: ["لوجو", "شعار", "هوية", "جرافيك", "تصميم شعار"],
    },
    "digital/social-media": {
        en: ["social media", "facebook", "instagram", "manage pages"],
        ar: ["سوشيال", "سوشيال ميديا", "فيسبوك", "انستجرام", "ادارة صفحات"],
    },
    "digital/ux-ui": {
        en: ["ux", "ui", "user experience", "user interface"],
        ar: ["تجربة المستخدم", "واجهة المستخدم", "يو اكس"],
    },
    "digital/design": {
        en: ["ui ux design", "interface design", "app design"],
        ar: ["تصميم واجهات", "تصميم تطبيق", "واجهات"],
    },
    "digital/video": {
        en: ["video", "video production", "filming", "commercial video"],
        ar: ["فيديو", "تصوير", "انتاج فيديو", "اعلان فيديو"],
    },
    "digital/motion": {
        en: ["motion", "motion graphics", "animation", "3d animation"],
        ar: ["موشن", "موشن جرافيك", "انيميشن", "تحريك"],
    },
    "digital/marketing": {
        en: ["seo", "digital marketing", "ads", "advertising", "google ads"],
        ar: ["سيو", "تسويق رقمي", "اعلانات", "حملات اعلانية", "تسويق الكتروني"],
    },
    "hardware/servers": {
        en: ["server", "servers", "server setup"],
        ar: ["سيرفر", "سيرفرات", "تجهيز سيرفرات"],
    },
    "hardware/networks": {
        en: ["network", "networking", "cabling", "wifi", "switches"],
        ar: ["شبكات", "شبكة", "كابلات", "واي فاي", "سويتشات"],
    },
    "hardware/maintenance": {
        en: ["maintenance", "maintenance contract", "support contract"],
        ar: ["صيانة", "عقد صيانة", "عقود صيانة"],
    },
    "hardware/cctv": {
        en: ["cctv", "cameras", "security cameras", "surveillance"],
        ar: ["كاميرات", "كاميرات مراقبة", "مراقبة", "انظمة امنية"],
    },
    "hardware/field_support": {
        en: ["field support", "on site support", "technician visit"],
        ar: ["دعم ميداني", "زيارة فني", "فني ميداني"],
    },
    "hardware/workstations": {
        en: ["laptop", "laptops", "workstation", "computers", "pc"],
        ar: ["لابتوب", "لابتوبات", "كمبيوتر", "اجهزة كمبيوتر", "محطات عمل"],
    },
    "hosting-vps/buying": {
        en: ["domain", "buy domain", "buy hosting", "domain registration"],
        ar: ["دومين", "شراء دومين", "حجز دومين", "نطاق"],
    },
    "hosting-vps/vps": {
        en: ["vps", "virtual server", "virtual private server"],
        ar: ["vps", "خادم افتراضي", "سيرفر افتراضي"],
    },
    "hosting-vps/cloud": {
        en: ["cloud hosting", "cloud server"],
        ar: ["استضافة سحابية", "سحابة", "كلاود"],
    },
    "hosting-vps/email": {
        en: ["business email", "official email", "company email", "emails"],
        ar: ["ايميل", "ايميلات", "بريد رسمي", "بريد الكتروني للشركات"],
    },
    "hosting-vps/migration": {
        en: ["migration", "migrate website", "transfer website", "move website"],
        ar: ["نقل", "نقل موقع", "نقل المواقع", "ترحيل", "انقل موقعي"],
    },
    "hosting-vps/dedicated": {
        en: ["dedicated server", "dedicated hosting"],
        ar: ["خادم مخصص", "سيرفر مخصص", "خوادم مخصصة"],
    },
    "it-accelerators/automation": {
        en: ["ai automation", "rpa", "smart automation"],
        ar: ["ذكاء اصطناعي", "اتمتة ذكية", "روبوتات برمجية"],
    },
    "it-accelerators/analytics": {
        en: ["analytics", "data analytics", "data analysis"],
        ar: ["تحليل بيانات", "تحليلات", "بيانات"],
    },
    "it-accelerators/business_intelligence": {
        en: ["business intelligence", "bi dashboards", "reporting dashboards"],
        ar: ["ذكاء الاعمال", "لوحات متابعة", "تقارير ذكية"],
    },
    "it-accelerators/consulting": {
        en: ["it consulting", "consulting", "technology consulting"],
        ar: ["استشارات تقنية", "استشارة تقنية", "استشارات"],
    },
    "it-accelerators/managed_it": {
        en: ["managed it operations", "it operations"],
        ar: ["عمليات تقنية المعلومات", "تشغيل الانظمة"],
    },
    "it-accelerators/cloud_transformation": {
        en: ["cloud transformation", "move to cloud", "cloud migration"],
        ar: ["تحول سحابي", "الانتقال للسحابة", "نقل للسحابة"],
    },
    "software/erp": {
        en: ["erp", "enterprise resource planning", "erp system"],
        ar: ["erp", "نظام erp", "تخطيط موارد"],
    },
    "software/crm": {
        en: ["crm", "customer relationship", "loyalty system"],
        ar: ["crm", "علاقات العملاء", "ادارة العملاء", "ولاء العملاء"],
    },
    "software/automation": {
        en: ["bpa", "business process automation", "workflow automation"],
        ar: ["اتمتة الاعمال", "اتمتة العمليات الادارية", "سير العمل"],
    },
    "software/custom": {
        en: ["custom app", "mobile app", "website", "app", "app development", "custom software"],
        ar: ["تطبيق", "موقع", "موقع الكتروني", "تطوير تطبيق", "تطوير موقع", "برمجة خاصة"],
    },
    "software/hrm": {
        en: ["hrm", "hr system", "human resources", "payroll"],
        ar: ["موارد بشرية", "شؤون موظفين", "رواتب", "حضور وانصراف"],
    },
    "software/bms": {
        en: ["bms", "business management system"],
        ar: ["نظام ادارة الاعمال", "ادارة اعمال"],
    },
}

/* ------------------------------------------------------------------ */
/* Generated intents from the service catalog.                        */
/* ------------------------------------------------------------------ */

function orderHref(slug: string): string {
    return `/quotation/request?service=${slug}`
}

function categoryIntent(category: ServiceCategory): NexbotIntent {
    const nameEn = labelEn(category.labelKey, category.enLabel)
    const nameAr = labelAr(category.labelKey, category.enLabel)
    const subtitleEn = labelEn(category.heroSubtitleKey, "")
    const subtitleAr = labelAr(category.heroSubtitleKey, "")
    const detailNamesEn = category.details.map((d) => labelEn(d.labelKey, d.enLabel))
    const detailNamesAr = category.details.map((d) => labelAr(d.labelKey, d.enLabel))
    const synonyms = CATEGORY_SYNONYMS[category.slug] ?? { en: [], ar: [] }

    const answerEn = category.details.length
        ? `${nameEn}: ${subtitleEn}\nIt includes: ${detailNamesEn.join(", ")}.\n[Browse ${nameEn}](${category.href}) or [order a service](${orderHref(category.slug)}).`
        : `${nameEn}: ${subtitleEn}\n[Browse ${nameEn}](${category.href}) or [request this service](${orderHref(category.slug)}).`
    const answerAr = category.details.length
        ? `${nameAr}: ${subtitleAr}\nوتشمل: ${detailNamesAr.join("، ")}.\n[تصفح ${nameAr}](${category.href}) أو [اطلب خدمة](${orderHref(category.slug)}).`
        : `${nameAr}: ${subtitleAr}\n[تصفح ${nameAr}](${category.href}) أو [اطلب هذه الخدمة](${orderHref(category.slug)}).`

    return {
        id: `category-${category.slug}`,
        keywords: {
            en: unique([nameEn, category.enLabel, category.slug.replace(/-/g, " "), ...synonyms.en]),
            ar: unique([nameAr, ...synonyms.ar]),
        },
        answer: { en: answerEn, ar: answerAr },
        suggestions: {
            en: chips("en", ["order", "price", "consultation", "contact"]),
            ar: chips("ar", ["order", "price", "consultation", "contact"]),
        },
        links: [
            { labelEn: nameEn, labelAr: nameAr, href: category.href },
            { labelEn: "Order a service", labelAr: "اطلب خدمة", href: orderHref(category.slug) },
        ],
    }
}

/**
 * Slug tokens that appear in more than one detail (automation, design,
 * cloud) or are too generic (support) are not used as bare keywords,
 * so they cannot tie two details against each other.
 */
const GENERIC_SLUG_TOKENS = new Set(["support"])

function uniqueSlugTokens(): Map<string, string[]> {
    const owners = new Map<string, string[]>()
    for (const category of SERVICE_CATEGORIES) {
        for (const detail of category.details) {
            const segment = detail.slug.split("/")[1] ?? ""
            for (const token of segment.split(/[-_]/)) {
                if (token.length <= 2 || GENERIC_SLUG_TOKENS.has(token)) continue
                owners.set(token, [...(owners.get(token) ?? []), detail.slug])
            }
        }
    }
    const bySlug = new Map<string, string[]>()
    for (const [token, slugs] of owners) {
        if (slugs.length === 1) {
            bySlug.set(slugs[0], [...(bySlug.get(slugs[0]) ?? []), token])
        }
    }
    return bySlug
}

const SLUG_TOKENS = uniqueSlugTokens()

function detailIntent(category: ServiceCategory, detail: ServiceDetail): NexbotIntent {
    const nameEn = labelEn(detail.labelKey, detail.enLabel)
    const nameAr = labelAr(detail.labelKey, detail.enLabel)
    const categoryEn = labelEn(category.labelKey, category.enLabel)
    const categoryAr = labelAr(category.labelKey, category.enLabel)
    const synonyms = DETAIL_SYNONYMS[detail.slug] ?? { en: [], ar: [] }
    const segment = detail.slug.split("/")[1] ?? ""
    // The accelerators managed_it segment phrase would tie with the
    // Managed IT category name, so that detail matches on its label
    // and synonyms only.
    const segmentTokens = segment.split(/[-_]/)
    const segmentPhrase =
        detail.slug === "it-accelerators/managed_it" ||
        (segmentTokens.length === 1 && !(SLUG_TOKENS.get(detail.slug) ?? []).includes(segment))
            ? ""
            : segmentTokens.join(" ")

    return {
        id: `service-${detail.slug.replace(/\//g, "-")}`,
        keywords: {
            en: unique([
                nameEn,
                detail.enLabel,
                segmentPhrase,
                ...(SLUG_TOKENS.get(detail.slug) ?? []),
                ...synonyms.en,
            ]),
            ar: unique([nameAr, ...synonyms.ar]),
        },
        answer: {
            en: `${nameEn} is part of our ${categoryEn}.\n[See the service details](${detail.href}), or [order it now](${orderHref(detail.slug)}) and our team will prepare your quotation.`,
            ar: `${nameAr} ضمن ${categoryAr} لدينا.\n[شاهد تفاصيل الخدمة](${detail.href}) أو [اطلبها الآن](${orderHref(detail.slug)}) وسيجهز فريقنا عرض السعر الخاص بك.`,
        },
        suggestions: {
            en: [
                { label: "Order this service", message: `I want to order ${detail.enLabel}` },
                CHIP.en.price,
                { label: categoryEn, message: `Tell me about ${categoryEn}` },
                CHIP.en.contact,
            ],
            ar: [
                { label: "اطلب هذه الخدمة", message: `عايز اطلب ${nameAr}` },
                CHIP.ar.price,
                { label: categoryAr, message: `عايز اعرف عن ${categoryAr}` },
                CHIP.ar.contact,
            ],
        },
        links: [
            { labelEn: nameEn, labelAr: nameAr, href: detail.href },
            { labelEn: "Order this service", labelAr: "اطلب هذه الخدمة", href: orderHref(detail.slug) },
        ],
    }
}

export const NEXBOT_CATEGORY_INTENTS: NexbotIntent[] = SERVICE_CATEGORIES.map(categoryIntent)

export const NEXBOT_DETAIL_INTENTS: NexbotIntent[] = SERVICE_CATEGORIES.flatMap((category) =>
    category.details.map((detail) => detailIntent(category, detail))
)

/* ------------------------------------------------------------------ */
/* Hand written FAQ intents. Verified facts only: phone               */
/* +20 103 162 0990, info@nexitsolu.com, sales@nexitsolu.com,         */
/* Cairo, Egypt, Pencil Studio partner, free consultation, store      */
/* payment by COD, e-wallet or InstaPay, manual subscription renewal  */
/* by an admin with expiry enforced, invoice and quotation PDFs.      */
/* ------------------------------------------------------------------ */

interface FaqSpec {
    id: string
    en: string[]
    ar: string[]
    answerEn: string
    answerAr: string
    chips: ChipKey[]
    links?: NexbotLink[]
}

function faq(spec: FaqSpec): NexbotIntent {
    return {
        id: spec.id,
        keywords: { en: spec.en, ar: spec.ar },
        answer: { en: spec.answerEn, ar: spec.answerAr },
        suggestions: { en: chips("en", spec.chips), ar: chips("ar", spec.chips) },
        links: spec.links,
    }
}

const CONTACT_LINKS: NexbotLink[] = [
    { labelEn: "Contact page", labelAr: "صفحة التواصل", href: "/contact" },
]

export const NEXBOT_MANUAL_INTENTS: NexbotIntent[] = [
    faq({
        id: "greeting",
        en: ["hello", "hi", "hey", "good morning", "good evening", "good afternoon", "welcome", "greetings", "yo", "hiya"],
        ar: ["اهلا", "اهلا بيك", "اهلا وسهلا", "مرحبا", "السلام عليكم", "وعليكم السلام", "صباح الخير", "صباح النور", "مساء الخير", "مساء النور", "هاي", "هلا", "هلا والله", "يا هلا", "ازيك", "ازي حضرتك", "اهلين"],
        answerEn: "Hello, I am NexBot from NexIT Solutions. Ask me about our services, hosting, software, the store or your subscription.",
        answerAr: "أهلا بيك، أنا NexBot من NexIT Solutions. اسألني عن خدماتنا أو الاستضافة أو البرمجيات أو المتجر أو اشتراكك.",
        chips: ["services", "order", "hosting", "contact"],
    }),
    faq({
        id: "how-are-you",
        en: ["how are you", "how is it going", "hows it going", "whats up", "what is up", "how do you feel", "are you ok", "how are things"],
        ar: ["كيف حالك", "كيفك", "عامل ايه", "اخبارك ايه", "اخبارك", "ازيك عامل ايه", "عامل ايه النهارده", "طمني عليك", "ايه الاخبار", "كله تمام", "عامل ايه يا بوت"],
        answerEn: "I am doing great, thank you for asking. I am ready to help you with our services, hosting, software, the store or your subscription. What would you like to know?",
        answerAr: "أنا تمام الحمد لله، شكرا لسؤالك. جاهز أساعدك في خدماتنا أو الاستضافة أو البرمجيات أو المتجر أو اشتراكك. تحب تعرف ايه؟",
        chips: ["services", "order", "hosting", "contact"],
    }),
    faq({
        id: "what-can-you-do",
        en: ["what can you do", "how can you help", "help me", "what can you help with", "your capabilities", "what do you know"],
        ar: ["تقدر تساعدني في ايه", "تساعدني ازاي", "ممكن تساعدني", "ايه اللي تقدر تعمله", "قدراتك ايه", "ساعدني"],
        answerEn: "I can explain our services and plans, guide you to order a service or request a quotation, and answer questions about hosting, software, the store, subscriptions and support. Pick a suggestion below or ask me anything.",
        answerAr: "أقدر أشرح لك خدماتنا وخططنا، وأساعدك تطلب خدمة أو عرض سعر، وأجاوبك عن الاستضافة والبرمجيات والمتجر والاشتراكات والدعم. اختار اقتراح من تحت أو اسألني أي حاجة.",
        chips: ["services", "order", "hosting", "contact"],
    }),
    faq({
        id: "thanks",
        en: ["thanks", "thank you", "great thanks", "perfect thanks", "thank you so much", "appreciated", "thx"],
        ar: ["شكرا", "شكرا ليك", "شكرا جزيلا", "متشكر", "متشكر جدا", "تسلم", "تسلم ايدك", "الف شكر", "ربنا يخليك", "كتر خيرك"],
        answerEn: "You are welcome. If you need anything else about our services or your order, I am here.",
        answerAr: "العفو، تحت أمرك. لو احتجت أي حاجة تانية عن خدماتنا أو طلبك أنا موجود.",
        chips: ["services", "order", "contact"],
    }),
    faq({
        id: "goodbye",
        en: ["bye", "goodbye", "see you", "see you later", "that is all", "good night"],
        ar: ["مع السلامة", "باي", "الى اللقاء", "خلاص كده", "تصبح على خير", "اشوفك بعدين", "سلام"],
        answerEn: "Goodbye, and thank you for visiting NexIT Solutions. You can reach us anytime at info@nexitsolu.com.",
        answerAr: "مع السلامة، وشكرا لزيارتك NexIT Solutions. تقدر تتواصل معانا في أي وقت على info@nexitsolu.com.",
        chips: ["services", "contact", "consultation"],
    }),
    faq({
        id: "who-are-you",
        en: ["who are you", "what are you", "are you a robot", "are you ai", "your name", "what is your name", "who is this", "what do you do"],
        ar: ["انت مين", "من انت", "اسمك ايه", "انت روبوت", "انت ذكاء اصطناعي", "بتشتغل ايه", "انت بوت", "مين اللي بيكلمني"],
        answerEn: "I am NexBot, the assistant on the NexIT Solutions website. I answer from our service catalog and company information, and I can point you to the team when you need a person.",
        answerAr: "أنا NexBot، المساعد الموجود على موقع NexIT Solutions. بجاوب من كتالوج خدماتنا ومعلومات الشركة، وأقدر أوصلك بالفريق لو احتجت تكلم شخص.",
        chips: ["services", "order", "contact"],
    }),
    faq({
        id: "company-about",
        en: ["about nexit", "about the company", "who is nexit", "what is nexit", "company profile"],
        ar: ["عن الشركة", "من هي نيكسيت", "ايه هي نيكسيت", "نبذة عن الشركة", "عن نيكسيت"],
        answerEn: "NexIT Solutions is based in Cairo, Egypt. We provide integrated software and infrastructure solutions, from managed IT and hosting to digital services and enterprise systems like ERP and CRM.",
        answerAr: "NexIT Solutions مقرها القاهرة، مصر. بنقدم حلول برمجيات وبنية تحتية متكاملة، من إدارة تقنية المعلومات والاستضافة إلى الخدمات الرقمية وأنظمة الشركات مثل ERP و CRM.",
        chips: ["services", "consultation", "contact"],
        links: [{ labelEn: "About NexIT", labelAr: "عن NexIT", href: "/about/nexit-land" }],
    }),
    faq({
        id: "contact",
        en: ["contact", "contact you", "how can i contact you", "reach you", "get in touch", "talk to you"],
        ar: ["اتواصل معاكم", "ازاي اتواصل", "التواصل", "اكلمكم ازاي", "وسائل التواصل"],
        answerEn: "You can reach us by phone at +20 103 162 0990, by email at info@nexitsolu.com or sales@nexitsolu.com, or through the [contact page](/contact).",
        answerAr: "تقدر تتواصل معانا بالتليفون على ‎+20 103 162 0990‎، أو بالإيميل info@nexitsolu.com أو sales@nexitsolu.com، أو من [صفحة التواصل](/contact).",
        chips: ["services", "order", "consultation"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "whatsapp",
        en: ["whatsapp", "whats app", "message you on whatsapp"],
        ar: ["واتساب", "واتس اب", "رقم الواتساب", "اكلمكم واتساب"],
        answerEn: "You can message us on WhatsApp at +20 103 162 0990, or use the [contact page](/contact) and our team will reply.",
        answerAr: "تقدر تبعتلنا على واتساب على ‎+20 103 162 0990‎، أو تستخدم [صفحة التواصل](/contact) وفريقنا هيرد عليك.",
        chips: ["contact", "order", "services"],
        links: [{ labelEn: "WhatsApp", labelAr: "واتساب", href: "https://wa.me/201031620990" }, ...CONTACT_LINKS],
    }),
    faq({
        id: "email",
        en: ["email address", "your email", "send an email", "mail address"],
        ar: ["البريد الالكتروني للشركة", "ايميل الشركة", "ابعت ايميل", "عنوان البريد"],
        answerEn: "Our email is info@nexitsolu.com, and for sales enquiries you can write to sales@nexitsolu.com.",
        answerAr: "إيميلنا هو info@nexitsolu.com، ولاستفسارات المبيعات تقدر تبعت على sales@nexitsolu.com.",
        chips: ["contact", "order", "consultation"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "phone",
        en: ["phone number", "your phone", "call you", "telephone", "mobile number"],
        ar: ["رقم التليفون", "رقم الهاتف", "رقم الموبايل", "اتصل بيكم"],
        answerEn: "Our phone number is +20 103 162 0990. You can also write to info@nexitsolu.com.",
        answerAr: "رقم تليفوننا هو ‎+20 103 162 0990‎. وتقدر كمان تبعتلنا على info@nexitsolu.com.",
        chips: ["contact", "order", "services"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "location",
        en: ["location", "where are you", "your address", "office address", "based where"],
        ar: ["العنوان", "عنوانكم", "مكانكم فين", "فين مكانكم", "مقر الشركة", "انتوا فين", "اللوكيشن"],
        answerEn: "NexIT Solutions is based in Cairo, Egypt. For visits or detailed directions, contact us at +20 103 162 0990 or info@nexitsolu.com.",
        answerAr: "مقر NexIT Solutions في القاهرة، مصر. للزيارات أو تفاصيل العنوان تواصل معانا على ‎+20 103 162 0990‎ أو info@nexitsolu.com.",
        chips: ["contact", "services", "consultation"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "services-list",
        en: ["what services do you offer", "your services", "list of services", "services you provide", "what do you offer", "all services", "nexit services", "servces"],
        ar: ["الخدمات اللي بتقدموها", "خدماتكم", "ايه الخدمات", "قائمة الخدمات", "بتقدموا ايه", "كل الخدمات"],
        answerEn: "We offer six service areas: Digital Services, Hardware Solutions, Hosting and VPS, IT Accelerators, Software Development and Managed IT.\nBrowse them all on the [services page](/services).",
        answerAr: "بنقدم ستة مجالات خدمات: الخدمات الرقمية، حلول الأجهزة، الاستضافة والخوادم الافتراضية، مسرعات تكنولوجيا المعلومات، تطوير البرمجيات، وإدارة تكنولوجيا المعلومات.\nتصفحها كلها من [صفحة الخدمات](/services).",
        chips: ["hosting", "software", "managedIt", "order"],
        links: [{ labelEn: "All services", labelAr: "كل الخدمات", href: "/services" }],
    }),
    faq({
        id: "order-service",
        en: ["how do i order a service", "order a service", "request a service", "how to order", "i want a service", "book a service"],
        ar: ["اطلب خدمة", "ازاي اطلب", "طلب خدمة", "عايز خدمة", "احجز خدمة", "طريقة الطلب"],
        answerEn: "Pick the service from the [services page](/services), then send a [quotation request](/quotation/request) with your details. Our team reviews it and replies with the next steps and price.",
        answerAr: "اختار الخدمة من [صفحة الخدمات](/services)، وبعدين ابعت [طلب عرض سعر](/quotation/request) ببياناتك. فريقنا هيراجعه ويرد عليك بالخطوات التالية والسعر.",
        chips: ["services", "price", "consultation", "contact"],
        links: [
            { labelEn: "Services", labelAr: "الخدمات", href: "/services" },
            { labelEn: "Quotation request", labelAr: "طلب عرض سعر", href: "/quotation/request" },
        ],
    }),
    faq({
        id: "quotation-request",
        en: ["quotation request", "request a quotation", "get a quote", "request a quote", "send quotation"],
        ar: ["طلب عرض سعر", "عرض سعر", "اطلب عرض سعر", "كوتيشن", "عايز عرض سعر"],
        answerEn: "Send your requirements through the [quotation request form](/quotation/request) and our team will prepare your quotation. You can attach the service you need from its page as well.",
        answerAr: "ابعت متطلباتك من [نموذج طلب عرض السعر](/quotation/request) وفريقنا هيجهز عرض السعر. وتقدر كمان تختار الخدمة من صفحتها مباشرة.",
        chips: ["order", "services", "contact"],
        links: [{ labelEn: "Quotation request", labelAr: "طلب عرض سعر", href: "/quotation/request" }],
    }),
    faq({
        id: "price-general",
        en: ["how much", "price", "prices", "cost", "how much does it cost", "pricing", "get a price"],
        ar: ["سعر خدمة", "الاسعار", "بكام", "تكلفة", "سعرها كام", "الاسعار ايه"],
        answerEn: "Pricing depends on the scope of each service, so we price it per request. Send a [quotation request](/quotation/request) with what you need and our team will reply with the price. Hosting plans and pricing are shown on the hosting page.",
        answerAr: "السعر بيختلف حسب نطاق كل خدمة، فبنحدده لكل طلب على حدة. ابعت [طلب عرض سعر](/quotation/request) باللي محتاجه وفريقنا هيرد عليك بالسعر. وخطط وأسعار الاستضافة موجودة في صفحة الاستضافة.",
        chips: ["order", "hosting", "consultation", "contact"],
        links: [{ labelEn: "Quotation request", labelAr: "طلب عرض سعر", href: "/quotation/request" }],
    }),
    faq({
        id: "consultation",
        en: ["free consultation", "book a consultation", "consultation", "talk to an expert", "advice"],
        ar: ["استشارة مجانية", "احجز استشارة", "استشارة", "اكلم خبير", "محتاج نصيحة"],
        answerEn: "We offer a free consultation. Tell us what you are planning through the [contact page](/contact) or a [quotation request](/quotation/request), and our team will get back to you.",
        answerAr: "بنقدم استشارة مجانية. قولنا بتخطط لإيه من [صفحة التواصل](/contact) أو [طلب عرض سعر](/quotation/request)، وفريقنا هيتواصل معاك.",
        chips: ["services", "order", "contact"],
        links: [...CONTACT_LINKS, { labelEn: "Quotation request", labelAr: "طلب عرض سعر", href: "/quotation/request" }],
    }),
    faq({
        id: "hosting-plans",
        en: ["hosting price", "hosting plans", "hosting pricing", "vps price", "vps plans", "how much is hosting"],
        ar: ["سعر الاستضافة", "اسعار الاستضافة", "خطط الاستضافة", "باقات الاستضافة", "سعر vps", "اسعار الخوادم"],
        answerEn: "Hosting plans and their pricing are shown on the [hosting page](/services/hosting-vps). Pick a plan there, or send a [quotation request](/quotation/request?service=hosting-vps) and our team will confirm the right option for you.",
        answerAr: "خطط الاستضافة وأسعارها موجودة في [صفحة الاستضافة](/services/hosting-vps). اختار الخطة من هناك، أو ابعت [طلب عرض سعر](/quotation/request?service=hosting-vps) وفريقنا هيأكدلك الخيار المناسب.",
        chips: ["hosting", "order", "contact"],
        links: [
            { labelEn: "Hosting and VPS", labelAr: "الاستضافة والخوادم", href: "/services/hosting-vps" },
            { labelEn: "Order hosting", labelAr: "اطلب الاستضافة", href: "/quotation/request?service=hosting-vps" },
        ],
    }),
    faq({
        id: "subscription-what",
        en: ["how do subscriptions work", "subscription", "subscriptions", "what is a subscription", "my subscription"],
        ar: ["الاشتراكات بتشتغل", "اشتراكات", "اشتراك", "ما هو الاشتراك", "اشتراكي"],
        answerEn: "Subscriptions cover recurring services on your account. You can see your subscriptions and their status from your [profile](/profile) after signing in.",
        answerAr: "الاشتراكات بتغطي الخدمات المتكررة على حسابك. تقدر تشوف اشتراكاتك وحالتها من [حسابك](/profile) بعد تسجيل الدخول.",
        chips: ["contact", "payment", "support"],
        links: [{ labelEn: "My profile", labelAr: "حسابي", href: "/profile" }],
    }),
    faq({
        id: "subscription-renew",
        en: ["renew subscription", "subscription renewal", "renew my subscription", "extend subscription"],
        ar: ["تجديد الاشتراك", "اجدد الاشتراك", "تجديد اشتراكي", "تمديد الاشتراك"],
        answerEn: "Subscription renewal is handled manually by our admin team. Contact us at info@nexitsolu.com or +20 103 162 0990 with your account details and we will renew it for you.",
        answerAr: "تجديد الاشتراك بيتم يدويًا عن طريق فريق الإدارة عندنا. تواصل معانا على info@nexitsolu.com أو ‎+20 103 162 0990‎ ببيانات حسابك وهنقوم بالتجديد.",
        chips: ["contact", "payment", "support"],
        links: [...CONTACT_LINKS, { labelEn: "My profile", labelAr: "حسابي", href: "/profile" }],
    }),
    faq({
        id: "subscription-cancel",
        en: ["cancel subscription", "subscription expired", "subscription expiry", "end subscription", "stop subscription"],
        ar: ["الغاء الاشتراك", "انتهاء الاشتراك", "الاشتراك انتهى", "اوقف الاشتراك", "الغي اشتراكي"],
        answerEn: "When a subscription expires, the related service stops until it is renewed. To cancel or ask about an expired subscription, contact us at info@nexitsolu.com and our team will handle it with you.",
        answerAr: "لما الاشتراك ينتهي، الخدمة المرتبطة بيه بتتوقف لحد ما يتجدد. للإلغاء أو الاستفسار عن اشتراك منتهي، تواصل معانا على info@nexitsolu.com وفريقنا هيتابع معاك.",
        chips: ["contact", "support", "services"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "invoice",
        en: ["invoice", "my invoice", "invoice pdf", "billing invoice", "receipt"],
        ar: ["فاتورة", "الفاتورة", "فاتورة pdf", "ايصال", "فواتيري"],
        answerEn: "Invoices are issued as PDF documents for your orders and services. For a copy of your invoice, contact us at info@nexitsolu.com with your order details.",
        answerAr: "الفواتير بتصدر كمستندات PDF لطلباتك وخدماتك. لطلب نسخة من فاتورتك، تواصل معانا على info@nexitsolu.com مع بيانات طلبك.",
        chips: ["contact", "payment", "support"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "quotation-doc",
        en: ["quotation pdf", "quotation document", "quote document", "quotation file"],
        ar: ["مستند عرض السعر", "عرض السعر pdf", "ملف عرض السعر", "نسخة عرض السعر"],
        answerEn: "Quotations are prepared as PDF documents after you send a [quotation request](/quotation/request). For a copy of an existing quotation, contact us at sales@nexitsolu.com.",
        answerAr: "عروض الأسعار بتتجهز كمستندات PDF بعد ما تبعت [طلب عرض سعر](/quotation/request). لطلب نسخة من عرض سعر موجود، تواصل معانا على sales@nexitsolu.com.",
        chips: ["order", "price", "contact"],
        links: [{ labelEn: "Quotation request", labelAr: "طلب عرض سعر", href: "/quotation/request" }],
    }),
    faq({
        id: "payment-methods",
        en: ["payment methods", "how can i pay", "pay online", "cash on delivery", "instapay", "e wallet"],
        ar: ["طرق الدفع", "ادفع ازاي", "الدفع عند الاستلام", "انستاباي", "محفظة الكترونية", "فودافون كاش"],
        answerEn: "In our store you can pay cash on delivery, by e-wallet (Vodafone Cash, Orange Cash or Etisalat Cash), or through InstaPay at checkout.",
        answerAr: "في متجرنا تقدر تدفع كاش عند الاستلام، أو بالمحفظة الإلكترونية (فودافون كاش أو أورانج كاش أو اتصالات كاش)، أو عن طريق إنستاباي عند إتمام الشراء.",
        chips: ["store", "order", "contact"],
        links: [{ labelEn: "Store", labelAr: "المتجر", href: "/store" }],
    }),
    faq({
        id: "store",
        en: ["store", "shop", "buy products", "products", "online store"],
        ar: ["المتجر", "اشتري منتجات", "المنتجات", "متجر الكتروني", "تسوق"],
        answerEn: "Our [store](/store) sells IT hardware, licenses and digital services. Browse the products, add what you need to the cart and check out online.",
        answerAr: "[متجرنا](/store) بيبيع أجهزة تقنية المعلومات والتراخيص والخدمات الرقمية. تصفح المنتجات وضيف اللي محتاجه للسلة وأتمم الشراء أونلاين.",
        chips: ["payment", "contact", "services"],
        links: [{ labelEn: "Store", labelAr: "المتجر", href: "/store" }],
    }),
    faq({
        id: "store-order",
        en: ["order from the store", "how do i order from the store", "buy from store", "checkout", "place an order"],
        ar: ["اطلب من المتجر", "اشتري من المتجر", "اتمام الشراء", "اعمل اوردر", "طلب منتج"],
        answerEn: "Open the [store](/store), add the product to your cart, then complete checkout with your details and choose cash on delivery, e-wallet or InstaPay.",
        answerAr: "افتح [المتجر](/store)، ضيف المنتج للسلة، وبعدين أكمل إتمام الشراء ببياناتك واختار الدفع عند الاستلام أو المحفظة الإلكترونية أو إنستاباي.",
        chips: ["payment", "store", "contact"],
        links: [
            { labelEn: "Store", labelAr: "المتجر", href: "/store" },
            { labelEn: "Cart", labelAr: "السلة", href: "/store/cart" },
        ],
    }),
    faq({
        id: "delivery-shipping",
        en: ["delivery", "shipping", "shipping fees", "delivery fees", "ship to"],
        ar: ["الشحن", "التوصيل", "مصاريف الشحن", "رسوم التوصيل", "بتوصلوا لفين", "الشحن بكام", "سعر الشحن", "تكلفة الشحن"],
        answerEn: "Shipping zones and fees are shown during checkout in the [store](/store) before you confirm your order, based on your delivery address.",
        answerAr: "مناطق ورسوم الشحن بتظهر أثناء إتمام الشراء في [المتجر](/store) قبل تأكيد الطلب، حسب عنوان التوصيل بتاعك.",
        chips: ["store", "payment", "contact"],
        links: [{ labelEn: "Store", labelAr: "المتجر", href: "/store" }],
    }),
    faq({
        id: "track-order",
        en: ["track order", "track my order", "order status", "where is my order"],
        ar: ["تتبع الطلب", "حالة الطلب", "الاوردر وصل فين", "طلبى وصل", "متابعة الطلب"],
        answerEn: "You can follow your orders from your [profile](/profile) after signing in. If you need help with a specific order, contact us at info@nexitsolu.com with your order details.",
        answerAr: "تقدر تتابع طلباتك من [حسابك](/profile) بعد تسجيل الدخول. ولو محتاج مساعدة في طلب معين، تواصل معانا على info@nexitsolu.com مع بيانات الطلب.",
        chips: ["store", "contact", "support"],
        links: [{ labelEn: "My profile", labelAr: "حسابي", href: "/profile" }],
    }),
    faq({
        id: "account-register",
        en: ["create account", "register", "sign up", "new account", "join"],
        ar: ["انشاء حساب", "تسجيل حساب", "اعمل حساب", "حساب جديد", "اسجل"],
        answerEn: "You can create an account from the [register page](/register). Companies can also register through the corporate registration option there.",
        answerAr: "تقدر تنشئ حساب من [صفحة التسجيل](/register). والشركات تقدر كمان تسجل من خيار تسجيل الشركات الموجود هناك.",
        chips: ["store", "order", "contact"],
        links: [{ labelEn: "Register", labelAr: "إنشاء حساب", href: "/register" }],
    }),
    faq({
        id: "account-login",
        en: ["login", "sign in", "log in", "my account"],
        ar: ["تسجيل الدخول", "ادخل حسابي", "حسابي", "لوج ان"],
        answerEn: "Sign in from the [login page](/login) with your account email and password. After signing in you can reach your profile, orders and subscriptions.",
        answerAr: "سجل دخولك من [صفحة تسجيل الدخول](/login) بإيميل حسابك وكلمة المرور. وبعد الدخول تقدر توصل لحسابك وطلباتك واشتراكاتك.",
        chips: ["store", "subscription", "support"],
        links: [
            { labelEn: "Login", labelAr: "تسجيل الدخول", href: "/login" },
            { labelEn: "My profile", labelAr: "حسابي", href: "/profile" },
        ],
    }),
    faq({
        id: "password",
        en: ["forgot password", "reset password", "password", "cannot sign in", "locked out"],
        ar: ["نسيت كلمة المرور", "كلمة المرور", "مش عارف ادخل", "استعادة كلمة السر", "الباسورد"],
        answerEn: "If you cannot sign in, contact our support at info@nexitsolu.com from your account email and the team will help you regain access.",
        answerAr: "لو مش قادر تسجل دخولك، تواصل مع الدعم على info@nexitsolu.com من إيميل حسابك والفريق هيساعدك ترجع تدخل حسابك.",
        chips: ["contact", "support", "services"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "support-ticket",
        en: ["technical support", "support ticket", "open a ticket", "help desk", "i need help", "support"],
        ar: ["دعم فني", "تذكرة دعم", "افتح تذكرة", "محتاج مساعدة", "الدعم", "مساعدة فنية"],
        answerEn: "For technical support, message us through the [contact page](/contact) or email info@nexitsolu.com with your issue details, and our team will follow up with you.",
        answerAr: "للحصول على دعم فني، ابعتلنا من [صفحة التواصل](/contact) أو على info@nexitsolu.com بتفاصيل المشكلة، وفريقنا هيتابع معاك.",
        chips: ["contact", "managedIt", "services"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "managed-it-how",
        en: ["how does managed it work", "managed it service", "it department service", "outsource it"],
        ar: ["ازاي بتشتغل إدارة تكنولوجيا المعلومات", "خدمة الادارة التقنية", "قسم it خارجي", "ادارة الانظمة عندنا"],
        answerEn: "Managed IT means we act as your dedicated IT department: infrastructure, network, cloud and employee support, scoped to your company size and needs.\nSee [Managed IT](/services/managed-it) or [request it](/quotation/request?service=managed-it).",
        answerAr: "إدارة تكنولوجيا المعلومات معناها إننا بنشتغل كقسم تقنية معلومات مخصص لشركتك: البنية التحتية والشبكات والسحابة ودعم الموظفين، حسب حجم شركتك واحتياجاتها.\nشوف [إدارة تكنولوجيا المعلومات](/services/managed-it) أو [اطلبها](/quotation/request?service=managed-it).",
        chips: ["order", "consultation", "contact"],
        links: [
            { labelEn: "Managed IT", labelAr: "إدارة تكنولوجيا المعلومات", href: "/services/managed-it" },
            { labelEn: "Request Managed IT", labelAr: "اطلب إدارة تقنية المعلومات", href: "/quotation/request?service=managed-it" },
        ],
    }),
    faq({
        id: "pencil-studio",
        en: ["pencil studio", "pencil agency", "dipencil"],
        ar: ["بينسل استوديو", "بينسل", "pencil studio"],
        answerEn: "NexIT Solutions is powered and supported by our strategic partner Pencil Studio, a creative agency for branding, digital marketing, web and mobile development and Amazon services.",
        answerAr: "NexIT Solutions مدعومة من شريكنا الاستراتيجي Pencil Studio، وهي وكالة إبداعية متخصصة في الهوية البصرية والتسويق الرقمي وتطوير المواقع والتطبيقات وخدمات أمازون.",
        chips: ["services", "contact", "consultation"],
        links: [{ labelEn: "Our partners", labelAr: "شركاؤنا", href: "/about/partners" }],
    }),
    faq({
        id: "partners",
        en: ["partners", "your partners", "success partners", "who do you work with"],
        ar: ["الشركاء", "شركاء النجاح", "بتشتغلوا مع مين", "شركاؤكم"],
        answerEn: "Our strategic partner is Pencil Studio, and our listed global partners include Microsoft, AWS, Google and Hostinger. See the [partners page](/about/partners).",
        answerAr: "شريكنا الاستراتيجي هو Pencil Studio، وشركاؤنا العالميون المذكورون يشملون Microsoft و AWS و Google و Hostinger. شوف [صفحة الشركاء](/about/partners).",
        chips: ["services", "contact", "consultation"],
        links: [{ labelEn: "Our partners", labelAr: "شركاؤنا", href: "/about/partners" }],
    }),
    faq({
        id: "industries",
        en: ["industries", "sectors", "which industries", "industry solutions"],
        ar: ["القطاعات", "الصناعات", "بتخدموا قطاعات ايه", "حلول القطاعات"],
        answerEn: "We serve sectors including banking and financial services, retail and e-commerce, government, healthcare, telecommunications, energy, travel and tourism, hospitality, restaurants and manufacturing.",
        answerAr: "بنخدم قطاعات منها البنوك والخدمات المالية، التجزئة والتجارة الإلكترونية، الجهات الحكومية، الرعاية الصحية، الاتصالات، الطاقة، السفر والسياحة، الضيافة، المطاعم، والتصنيع.",
        chips: ["services", "consultation", "contact"],
        links: [{ labelEn: "Industry solutions", labelAr: "حلول القطاعات", href: "/resources/industries-solutions" }],
    }),
    faq({
        id: "tools-api",
        en: ["api integration", "api integrations", "integrate systems", "system integration"],
        ar: ["تكامل api", "ربط الانظمة", "تكامل الانظمة", "واجهات برمجية"],
        answerEn: "We connect accounting, administrative and mobile applications through secure APIs. See [API integrations](/tools/api-integrations), or [request a quotation](/quotation/request) for your integration.",
        answerAr: "بنربط تطبيقات المحاسبة والإدارة والموبايل عن طريق واجهات API آمنة. شوف [تكاملات API](/tools/api-integrations)، أو [اطلب عرض سعر](/quotation/request) للتكامل اللي محتاجه.",
        chips: ["software", "order", "contact"],
        links: [{ labelEn: "API integrations", labelAr: "تكاملات API", href: "/tools/api-integrations" }],
    }),
    faq({
        id: "tools-cms",
        en: ["cms plugins", "wordpress plugin", "magento plugin", "cms"],
        ar: ["اضافات ووردبريس", "بلجن", "اضافات cms", "ماجنتو"],
        answerEn: "We build custom plugins for WordPress, Magento and proprietary systems. See [CMS plugins](/tools/cms-plugins), or [request a quotation](/quotation/request) with what you need.",
        answerAr: "بنطور إضافات مخصصة لووردبريس وماجنتو والأنظمة الخاصة. شوف [إضافات CMS](/tools/cms-plugins)، أو [اطلب عرض سعر](/quotation/request) باللي محتاجه.",
        chips: ["software", "order", "contact"],
        links: [{ labelEn: "CMS plugins", labelAr: "إضافات CMS", href: "/tools/cms-plugins" }],
    }),
    faq({
        id: "tools-payment-gateway",
        en: ["payment gateway", "payment gateways", "accept payments online", "fawry", "paymob"],
        ar: ["بوابة دفع", "بوابات الدفع", "استقبال مدفوعات", "فوري", "باي موب"],
        answerEn: "We integrate electronic payment gateways such as Fawry, Paymob, Tabby, Tamara and Moyasar. See [payment gateways](/tools/payment-gateways), or [request a quotation](/quotation/request).",
        answerAr: "بنربط بوابات الدفع الإلكتروني مثل فوري و Paymob و Tabby و Tamara و Moyasar. شوف [بوابات الدفع](/tools/payment-gateways)، أو [اطلب عرض سعر](/quotation/request).",
        chips: ["software", "order", "contact"],
        links: [{ labelEn: "Payment gateways", labelAr: "بوابات الدفع", href: "/tools/payment-gateways" }],
    }),
    faq({
        id: "privacy",
        en: ["privacy", "privacy policy", "my data", "data protection"],
        ar: ["الخصوصية", "سياسة الخصوصية", "بياناتي", "حماية البيانات"],
        answerEn: "You can read how we handle your data in our [privacy policy](/privacy). For any question about your data, contact info@nexitsolu.com.",
        answerAr: "تقدر تقرأ إزاي بنتعامل مع بياناتك في [سياسة الخصوصية](/privacy). ولأي استفسار عن بياناتك تواصل معانا على info@nexitsolu.com.",
        chips: ["contact", "services", "support"],
        links: [{ labelEn: "Privacy policy", labelAr: "سياسة الخصوصية", href: "/privacy" }],
    }),
    faq({
        id: "terms",
        en: ["terms", "terms and conditions", "terms of service"],
        ar: ["الشروط والاحكام", "شروط الاستخدام", "الشروط"],
        answerEn: "Our [terms and conditions](/terms) explain the rules for using our website, store and services.",
        answerAr: "[الشروط والأحكام](/terms) عندنا بتوضح قواعد استخدام موقعنا ومتجرنا وخدماتنا.",
        chips: ["contact", "services", "support"],
        links: [{ labelEn: "Terms and conditions", labelAr: "الشروط والأحكام", href: "/terms" }],
    }),
    faq({
        id: "careers",
        en: ["careers", "jobs", "hiring", "work with you", "job vacancy", "cv"],
        ar: ["وظائف", "اشتغل معاكم", "توظيف", "فرص عمل", "ابعت cv", "السيرة الذاتية"],
        answerEn: "For career enquiries, send your CV to info@nexitsolu.com and our team will review it and contact you if there is a suitable opening.",
        answerAr: "لاستفسارات التوظيف، ابعت سيرتك الذاتية على info@nexitsolu.com وفريقنا هيراجعها ويتواصل معاك لو فيه فرصة مناسبة.",
        chips: ["contact", "services", "consultation"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "complaint",
        en: ["complaint", "i have a complaint", "bad experience", "not happy", "problem with my order"],
        ar: ["شكوى", "عندي شكوى", "تجربة سيئة", "مش راضي", "مشكلة في طلبي"],
        answerEn: "Sorry to hear that. Please send the details through the [contact page](/contact) or to info@nexitsolu.com, and our team will review your case and follow up with you.",
        answerAr: "آسفين لسماع كده. ابعت التفاصيل من [صفحة التواصل](/contact) أو على info@nexitsolu.com، وفريقنا هيراجع حالتك ويتابع معاك.",
        chips: ["contact", "support", "services"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "human-agent",
        en: ["human agent", "talk to a human", "real person", "customer service", "agent"],
        ar: ["اكلم انسان", "موظف", "خدمة العملاء", "شخص حقيقي", "اكلم حد"],
        answerEn: "Of course. You can reach our team by phone at +20 103 162 0990, by email at info@nexitsolu.com, or through the [contact page](/contact).",
        answerAr: "طبعًا. تقدر توصل لفريقنا بالتليفون على ‎+20 103 162 0990‎، أو بالإيميل info@nexitsolu.com، أو من [صفحة التواصل](/contact).",
        chips: ["contact", "support", "services"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "working-hours",
        en: ["working hours", "opening hours", "when are you open", "business hours"],
        ar: ["مواعيد العمل", "ساعات العمل", "بتفتحوا امتى", "مواعيدكم"],
        answerEn: "You can send us a message anytime through the [contact page](/contact) or at info@nexitsolu.com, and our team will reply. You can also call +20 103 162 0990.",
        answerAr: "تقدر تبعتلنا رسالة في أي وقت من [صفحة التواصل](/contact) أو على info@nexitsolu.com، وفريقنا هيرد عليك. وتقدر كمان تتصل على ‎+20 103 162 0990‎.",
        chips: ["contact", "services", "consultation"],
        links: CONTACT_LINKS,
    }),
    faq({
        id: "arabic-support",
        en: ["arabic support", "speak arabic", "in arabic", "language"],
        ar: ["دعم بالعربي", "بتتكلموا عربي", "بالعربي", "اللغة العربية"],
        answerEn: "Yes, our website and support work in both English and Arabic. You can write to me in either language and I will reply in the same one.",
        answerAr: "أيوه، موقعنا والدعم عندنا شغالين بالإنجليزي والعربي. اكتبلي بأي لغة منهم وهرد عليك بنفس اللغة.",
        chips: ["services", "contact", "order"],
    }),
]

export const NEXBOT_INTENTS: NexbotIntent[] = [
    ...NEXBOT_MANUAL_INTENTS,
    ...NEXBOT_EXPANDED_MANUAL_INTENTS,
    ...NEXBOT_DEEP_SERVICE_INTENTS,
    ...NEXBOT_DEEP_CATEGORY_INTENTS,
    ...NEXBOT_DETAIL_INTENTS,
    ...NEXBOT_CATEGORY_INTENTS,
    ...CUSTOMER_INTENTS,
]

/**
 * Answer text for an intent, with a links line appended when the
 * intent carries links that are not already inside the answer.
 */
export function intentAnswer(intent: NexbotIntent, lang: NexbotLang): string {
    const answer = intent.answer[lang]
    const missing = (intent.links ?? []).filter((link) => !answer.includes(link.href))
    if (!missing.length) return answer
    const rendered = missing
        .map((link) => `[${lang === "ar" ? link.labelAr : link.labelEn}](${link.href})`)
        .join(" | ")
    return `${answer}\n${lang === "ar" ? "روابط مفيدة" : "Useful links"}: ${rendered}`
}
