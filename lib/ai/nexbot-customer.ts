import type { NexbotIntent, NexbotLang } from "./nexbot-kb"

// Customer wording is intentionally different from the formal catalog names.
// Scope prompts describe what to ask for, not a promise of included features.
interface Scenario {
    key: string
    service: string
    subject: [string, string]
    en: string[]
    ar: string[]
    reply: Record<NexbotLang, string>
    scope: Record<NexbotLang, string>
}

const scenarios: Scenario[] = [
    {
        key: "delivery-app", service: "software/custom",
        subject: ["a delivery app", "تطبيق توصيل"],
        en: ["delivery app", "build a courier app", "app for delivery drivers", "food delivery application"],
        ar: ["تطبيق توصيل", "ابلكيشن توصيل", "ابليكيشن دليفري", "ابلكيشن دليفري", "app توصيل", "تطبيق للمندوبين"],
        reply: {
            ar: "لو بتوصل طلبات، ابدأ بدورة الطلب من لحظة تسجيله لحد ما المندوب يسلّمه. هل العملاء هيطلبوا من التطبيق، ولا محتاج بس توزّع الطلبات على المندوبين وتتابع حالتها؟",
            en: "Start with how an order gets from dispatch to delivery. Will customers place orders in the app, or do you only need a dispatcher and a driver view?",
        },
        scope: { ar: "عدد الفروع، أدوار العميل والمندوب، وهل محتاج تتبّع مباشر أو دفع إلكتروني", en: "branch count, customer and driver roles, live tracking and payment requirements" },
    },
    {
        key: "online-shop", service: "software/custom",
        subject: ["an online store", "متجر إلكتروني"],
        en: ["build an online store", "sell online", "ecommerce website", "online shop for my business", "turn my shop into an online store"],
        ar: ["اعمل متجر الكتروني", "انشاء متجر الكتروني", "متجر اونلاين", "ابيع اونلاين", "ابيع منتجاتي علي النت", "متجر الكتروني بكام", "سعر متجر الكتروني", "اونلاين ستور", "online store لشركتي"],
        reply: {
            ar: "لو عندك محل وعايز تبيع أونلاين، حدّد الأول هل العميل هيطلب من كتالوج وتأكد الطلب بنفسك، ولا هيكمل الدفع والشحن من الموقع. لو عندك كاشير، مهم نعرف هل المخزون لازم يتحدّث مع كل بيعة.",
            en: "Do you want a catalog where you confirm orders manually, or a full checkout with payment and delivery? If you already use a till, tell us whether stock needs to sync after every sale.",
        },
        scope: { ar: "عدد المنتجات والمتغيرات، طرق الدفع والشحن، والربط بالمخزون", en: "product and variant counts, checkout, shipping and inventory sync" },
    },
    {
        key: "booking", service: "software/custom",
        subject: ["a booking system", "نظام حجوزات"],
        en: ["booking website", "appointment booking system", "online appointment scheduling", "booking app", "reservation system"],
        ar: ["موقع حجز مواعيد", "سيستم حجوزات", "نظام حجز مواعيد", "تطبيق حجز", "حجز مواعيد للعياده", "حجوزات اونلاين", "موقع حجوزات"],
        reply: {
            ar: "في نظام الحجز، أهم قرار هو إيه اللي العميل بيحجزه بالضبط، موعد مع شخص ولا مكان أو مورد. بعدها نحدد مدة الحجز، المواعيد المتاحة، وهل التأكيد تلقائي ولا بموافقة الموظف.",
            en: "Is the customer reserving time with a person, a room or a resource? That determines how availability works. Then decide on slot length and whether a staff member must confirm each booking.",
        },
        scope: { ar: "عدد الفروع والجداول، قواعد الإلغاء والتأكيد، وأي عربون أو تذكير مطلوب", en: "locations, calendars, cancellation rules, reminders and deposits" },
    },
    {
        key: "app", service: "software/custom",
        subject: ["a mobile app", "تطبيق موبايل"],
        en: ["mobile app for my business", "build a mobile app", "build an app", "android and ios app", "app for iphone and android", "mobile app cost"],
        ar: ["تطبيق موبايل", "ابلكيشن موبايل", "تطبيق للموبايل", "ابلكيشن لشركتي", "app اندرويد وايفون", "تطبيق اندرويد وايفون", "اعمل ابلكيشن", "اعمل ابليكيشن"],
        reply: {
            ar: "ابدأ بأهم حاجة المستخدم لازم يعملها من الموبايل، زي تسجيل طلب أو حجز موعد. هل محتاج Android وiPhone من أول إصدار؟ ولو عندك موقع أو نظام شغال، وضّح إيه اللي التطبيق هيتبادل معاه.",
            en: "What is the first task someone should complete on their phone? Start with that flow, then decide whether you need Android and iOS at launch and what data must sync with existing software.",
        },
        scope: { ar: "المنصات المطلوبة، الشاشات الأساسية، لوحة الإدارة والربط بأي نظام قائم", en: "target platforms, main screens, admin controls and connections to existing systems" },
    },
    {
        key: "website", service: "software/custom",
        subject: ["a company website", "موقع شركة"],
        en: ["company website", "website for my business", "build a website", "business website", "bilingual website", "website in arabic and english"],
        ar: ["موقع لشركتي", "موقع تعريفي", "ويب سايت", "ويبسايت لشركتي", "تصميم موقع", "اعمل موقع", "موقع للشركه", "مواقع بالعربي والانجليزي", "موقع عربي وانجليزي"],
        reply: {
            ar: "لو هدفك تعرض الشركة وتستقبل استفسارات، ابدأ بصفحات الخدمات ونماذج الأعمال والتواصل. لو الموقع بالعربي والإنجليزي، جهّز محتوى اللغتين وحدد مين هيحدّثه. هل الزائر محتاج كمان يحجز أو يدفع؟",
            en: "For an enquiry site, start with services, examples of work and a contact form. For Arabic and English, plan both versions of the content and who will update them. Should visitors also book or pay online?",
        },
        scope: { ar: "عدد الصفحات واللغات، جاهزية المحتوى، ونماذج التواصل أو الحجز", en: "page count, languages, content readiness and any enquiry or booking forms" },
    },
    {
        key: "inventory", service: "software/erp",
        subject: ["an inventory system", "نظام مخازن"],
        en: ["track stock and invoices", "manage my warehouse", "stock across branches", "inventory and billing", "stock management software"],
        ar: ["المخزن والفواتير", "المخازن والفواتير", "اداره المخازن", "برنامج مخازن", "مخزون الفروع", "اربط المخزن بالكاشير", "اداره المخزون والمبيعات", "متابعه المخزون"],
        reply: {
            ar: "لو الفاتورة لازم تخصم الكمية من المخزن، ابدأ بربط المبيعات والمشتريات وحركة الأصناف. نظام ERP مناسب لدراسة الربط ده، خصوصًا لو عندك أكتر من فرع. هل بتسجل المخزون حاليًا على Excel ولا برنامج؟",
            en: "If invoices must update stock, map sales, purchases and stock transfers together. An ERP is worth exploring for multiple branches. Are your existing records in spreadsheets or another system?",
        },
        scope: { ar: "عدد المخازن والأصناف والمستخدمين ومصدر البيانات الحالية", en: "warehouses, SKUs, users and the existing data source" },
    },
    {
        key: "leads", service: "software/crm",
        subject: ["a CRM", "نظام متابعة العملاء"],
        en: ["track sales leads", "manage customer follow ups", "follow up with customers", "track customer enquiries", "organize my sales team"],
        ar: ["لمتابعة العملاء", "متابعه العملاء", "انظم العملاء", "متابعة الليدز", "متابعه فريق المبيعات", "العملاء بتضيع", "ادارة ال leads", "انظم شغل السيلز"],
        reply: {
            ar: "الـCRM بيساعدك تعرف كل عميل وصل لمرحلة إيه، ومين مسؤول عنه وإمتى المتابعة الجاية. ابدأ بمراحل البيع عندك من الاستفسار لحد التعاقد. العملاء بييجوا من الموقع ولا الحملات ولا الاتنين؟",
            en: "A CRM tracks each lead, its owner, sales stage and next follow-up. Start by mapping the steps from enquiry to sale. Do leads arrive through your site, campaigns or both?",
        },
        scope: { ar: "حجم فريق البيع، مصادر العملاء، مراحل البيع والتقارير المطلوبة", en: "sales team size, lead sources, pipeline stages and reporting needs" },
    },
    {
        key: "branches", service: "hardware/networks",
        subject: ["branch networking", "ربط الفروع"],
        en: ["connect our branches", "link two offices", "connect multiple branches", "office wifi setup"],
        ar: ["اربط الفروع ببعض", "ربط الفروع", "اربط فرعين", "شبكه للمكتب", "اوزع الواي فاي في الشركه", "توصيل فروع الشركه"],
        reply: {
            ar: "لو محتاج الفروع توصل لنفس السيرفر أو الملفات، ده طلب ربط شبكات. لو هدفك توحيد المخزون والمبيعات بس، ممكن تكون محتاج نظام إدارة مش ربط الشبكات بالكامل. إيه اللي لازم يتشارك بين الفروع؟",
            en: "Shared access to an internal server is a network requirement. Shared stock and sales may only need a business system. What needs to be accessible from every branch?",
        },
        scope: { ar: "عدد المواقع والأجهزة، الاتصال المتاح بكل فرع والأنظمة المشتركة", en: "sites, devices, connections at each office and shared applications" },
    },
    {
        key: "mail", service: "hosting-vps/email",
        subject: ["business email", "بريد الشركات"],
        en: ["email with my domain", "company email accounts", "business email on my domain", "email for my employees"],
        ar: ["ايميل باسم شركتي", "ايميلات للموظفين", "ايميل بدومين الشركه", "ايميل رسمي للشركه", "ميل باسم الشركه", "ايميلات علي الدومين"],
        reply: {
            ar: "علشان تعمل بريد باسم شركتك، محتاج دومين وتحدد عناوين البريد المطلوبة. فرّق بين حساب لكل موظف وعنوان مشترك زي المبيعات. عندك دومين بالفعل؟ وهل فيه رسائل قديمة لازم تنتقل؟",
            en: "For email on your own domain, list individual mailboxes separately from shared addresses such as sales. Do you already own the domain, and do existing messages need moving?",
        },
        scope: { ar: "عدد الحسابات، المساحة المطلوبة لكل حساب، والدومين ونقل البريد القديم", en: "mailbox counts, storage per user, domain setup and mail migration" },
    },
    {
        key: "move", service: "hosting-vps/migration",
        subject: ["website migration", "نقل الموقع"],
        en: ["move my website", "switch hosting provider", "move my site to another host", "transfer my hosting"],
        ar: ["انقل موقعي من استضافة", "انقل الموقع", "انقل الاستضافه", "اغير شركه الاستضافه", "نقل موقعي لاستضافه تانيه"],
        reply: {
            ar: "قبل نقل الموقع، احصر الملفات وقاعدة البيانات والبريد المرتبط بالدومين. اتفق على نسخة احتياطية واختبار الموقع على الاستضافة الجديدة قبل تغيير توجيه الدومين. هل النقل للموقع بس ولا البريد كمان؟",
            en: "List the website files, database and mail tied to the domain. Plan a backup and a test on the new host before switching DNS. Is email moving with the site?",
        },
        scope: { ar: "حجم الملفات وقواعد البيانات، نقل البريد وفترة التوقف المقبولة", en: "data size, databases, email migration and allowable downtime" },
    },
    {
        key: "payments", service: "software/custom",
        subject: ["payment integration", "ربط بوابة دفع"],
        en: ["integrate a payment gateway", "take card payments on my website", "connect my store to a payment gateway", "add online payment to my store"],
        ar: ["ربط بوابه دفع", "اربط المتجر ببوابه دفع", "المتجر ببوابه دفع", "دفع اونلاين في موقعي", "اضيف دفع الكتروني", "اربط payment gateway", "ادفع بالفيزا علي موقعي"],
        reply: {
            ar: "ربط الدفع بموقعك بيختلف حسب منصة المتجر وبوابة الدفع. حدّد هل المطلوب دفع مرة واحدة ولا اشتراك متكرر، وإزاي حالة الطلب تتحدّث بعد نجاح الدفع أو فشله. اذكر اسم المنصة والبوابة من غير أي مفاتيح سرية.",
            en: "Tell us your store platform, gateway and whether payments are one-off or recurring. Include how orders should change after success or failure. Do not send API keys.",
        },
        scope: { ar: "منصة المتجر، بوابة الدفع، الدفع المتكرر والاسترداد المطلوب", en: "store platform, payment gateway, recurring billing and refund flows" },
    },
    {
        key: "backup", service: "it-accelerators/managed_it",
        subject: ["business backups", "نسخ بيانات الشركة"],
        en: ["back up company data", "company data backup", "backup for my business", "backups for office files"],
        ar: ["backup لبيانات الشركه", "باك اب للشركه", "نسخ احتياطي لبيانات الشركه", "نسخه احتياطيه للملفات", "احمي بياناتي من الضياع"],
        reply: {
            ar: "ابدأ بتحديد الملفات والأنظمة اللي توقفها يعطّل الشغل. بعدها حدّد قد إيه تقدر تتحمل فقد بيانات، والوقت المقبول لاسترجاعها. اطلب تجربة استرجاع ضمن النطاق عشان تتأكد إن النسخ قابلة للاستخدام.",
            en: "List the files and systems your business depends on. Decide how much recent work you could afford to lose and how quickly access must return. Include a restore test in your requirements.",
        },
        scope: { ar: "حجم البيانات، معدل التغيير، مدة الاحتفاظ ووقت الاسترجاع المطلوب", en: "data volume, change frequency, retention and recovery targets" },
    },
]

// Keep the subject in chip messages so a chip remains useful in a new chat.
export const CUSTOMER_INTENTS: NexbotIntent[] = scenarios.flatMap((item) => {
    const topic = item.key
    const [en, ar] = item.subject
    const quote = `/quotation/request?service=${item.service}`
    const questions = {
        price: { en: `How much for ${en}?`, ar: `تكلفة ${ar} كام؟` },
        timeline: { en: `What's the timeline for ${en}?`, ar: `مدة تنفيذ ${ar} قد إيه؟` },
        process: { en: `How do I get started with ${en}?`, ar: `أبدأ إزاي في ${ar}؟` },
    }
    const labels = {
        price: { en: "Pricing", ar: "التكلفة" },
        timeline: { en: "Timeline", ar: "مدة التنفيذ" },
        process: { en: "Getting started", ar: "أبدأ إزاي؟" },
    }
    type Kind = keyof typeof questions
    const kinds: Kind[] = ["price", "timeline", "process"]
    function chips(lang: NexbotLang, current?: Kind) {
        return kinds.filter(k => k !== current).map(k => ({
            label: labels[k][lang], message: questions[k][lang],
        }))
    }
    const answers = {
        price: {
            ar: `السعر بيتحدد حسب تفاصيل طلبك. أهم عوامل التكلفة هنا هي ${item.scope.ar}. ابعت التفاصيل المتاحة في [طلب عرض سعر مجاني](${quote}) عشان الفريق يحدد التكلفة.`,
            en: `The cost depends on ${item.scope.en}. Include those details in a [free quotation request](${quote}) for a scoped price.`,
        },
        timeline: {
            ar: `المدة بتتحدد بعد مراجعة ${item.scope.ar}. لو عندك موعد إطلاق، اذكره مع الأولويات في [طلب عرض السعر](${quote}) عشان الفريق يراجع إمكانية تسليم الأساسيات الأول.`,
            en: `Timing depends on ${item.scope.en}. Share your target launch date and priorities in a [quotation request](${quote}) so the team can assess a first release.`,
        },
        process: {
            ar: `ابدأ بكتابة الهدف، وإيه اللي عندك حاليًا، وإيه المطلوب في أول مرحلة. في حالتك وضّح كمان ${item.scope.ar}. [ابعت التفاصيل للفريق](${quote}).`,
            en: `Describe the goal, what you already have and the first outcome you need. Include ${item.scope.en}. [Send the brief](${quote}).`,
        },
    }
    return [
        {
            id: `customer-${topic}`,
            keywords: { en: item.en, ar: item.ar },
            answer: item.reply,
            suggestions: { en: chips("en"), ar: chips("ar") },
            links: [{ href: quote, labelEn: "Request a quote", labelAr: "اطلب عرض سعر" }],
        },
        ...kinds.map(kind => ({
            id: `customer-${topic}-${kind}`,
            keywords: { en: [questions[kind].en], ar: [questions[kind].ar] },
            answer: answers[kind],
            suggestions: { en: chips("en", kind), ar: chips("ar", kind) },
        })),
    ]
})

export const CUSTOMER_SERVICES = new Map(
    scenarios.map(item => [`customer-${item.key}`, `deep-${item.service.replace("/", "-")}`])
)

