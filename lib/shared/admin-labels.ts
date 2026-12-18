// Shared bilingual labels for the admin dashboard (Phase 5).
// One place for currency, status, role, and governorate names so the
// Arabic UI never shows raw enum codes or a hardcoded EGP label, and
// the customers, companies, and settings pages stop drifting apart.
// Stored values never change: governorate values stay the English
// names already saved on user records, only the display label is
// localized.

export type AdminLang = string

export function currencyLabel(lang: AdminLang): string {
    return lang === "ar" ? "ج.م" : "EGP"
}

const STATUS_LABELS: Record<string, { en: string; ar: string }> = {
    // R3 (C2-03): this map mirrors lib/shared/status-transitions.
    // Every status in that table has a label here; CONFIRMED,
    // PARTIALLY_PAID, NEW, and INACTIVE are legacy display values
    // kept so old stored rows never render as raw codes.
    // Orders
    PENDING: { en: "Pending", ar: "معلق" },
    CONFIRMED: { en: "Confirmed", ar: "مؤكد" },
    PROCESSING: { en: "Processing", ar: "قيد التجهيز" },
    SHIPPED: { en: "Shipped", ar: "تم الشحن" },
    DELIVERED: { en: "Delivered", ar: "تم التسليم" },
    CANCELLED: { en: "Cancelled", ar: "ملغى" },
    // Invoices and payments
    PAID: { en: "Paid", ar: "مدفوع" },
    UNPAID: { en: "Unpaid", ar: "غير مدفوع" },
    PARTIAL: { en: "Partially paid", ar: "مدفوع جزئياً" },
    PARTIALLY_PAID: { en: "Partially paid", ar: "مدفوع جزئياً" },
    // Quotations and leads
    SENT: { en: "Sent", ar: "تم الإرسال" },
    APPROVED: { en: "Approved", ar: "معتمد" },
    REJECTED: { en: "Rejected", ar: "مرفوض" },
    EXPIRED: { en: "Expired", ar: "منتهي" },
    NEW: { en: "New", ar: "جديد" },
    REVIEWED: { en: "Reviewed", ar: "تمت المراجعة" },
    CONVERTED: { en: "Converted", ar: "تم التحويل" },
    QUOTED: { en: "Quoted", ar: "تم التسعير" },
    HIDDEN: { en: "Hidden", ar: "مخفي" },
    // Users and subscriptions
    ACTIVE: { en: "Active", ar: "نشط" },
    BLOCKED: { en: "Blocked", ar: "محظور" },
    PENDING_VERIFICATION: { en: "Pending verification", ar: "بانتظار التحقق" },
    INACTIVE: { en: "Inactive", ar: "غير نشط" },
    ENDED: { en: "Ended", ar: "منتهي" },
    // Support, contact, managed IT
    IN_PROGRESS: { en: "In progress", ar: "قيد العمل" },
    IN_REVIEW: { en: "In review", ar: "قيد المراجعة" },
    RESOLVED: { en: "Resolved", ar: "تم الحل" },
    CLOSED: { en: "Closed", ar: "مغلق" },
    OPEN: { en: "Open", ar: "مفتوح" },
    UNREAD: { en: "Unread", ar: "غير مقروء" },
    READ: { en: "Read", ar: "مقروء" },
    REPLIED: { en: "Replied", ar: "تم الرد" },
    ACCEPTED: { en: "Accepted", ar: "مقبول" },
    // Reviews and purchases
    TRASHED: { en: "Trashed", ar: "في المهملات" },
    COMPLETED: { en: "Completed", ar: "مكتمل" },
}

export function statusLabel(status: string | null | undefined, lang: AdminLang): string {
    if (!status) return ""
    const entry = STATUS_LABELS[status]
    if (!entry) return status
    return lang === "ar" ? entry.ar : entry.en
}

const ROLE_LABELS: Record<string, { en: string; ar: string }> = {
    ADMIN: { en: "Admin", ar: "مدير" },
    COMPANY: { en: "Company", ar: "شركة" },
    CUSTOMER: { en: "Customer", ar: "عميل" },
}

export function roleLabel(role: string | null | undefined, lang: AdminLang): string {
    if (!role) return ""
    const entry = ROLE_LABELS[role]
    if (!entry) return role
    return lang === "ar" ? entry.ar : entry.en
}

// All 27 Egyptian governorates. `value` is the English name already
// stored on user records (kept for compatibility, including the
// existing "Assiut" spelling); `ar` is the Arabic display name.
// Sharqia was missing from the old per-page lists.
export const GOVERNORATES: { value: string; ar: string }[] = [
    { value: "Cairo", ar: "القاهرة" },
    { value: "Giza", ar: "الجيزة" },
    { value: "Alexandria", ar: "الإسكندرية" },
    { value: "Dakahlia", ar: "الدقهلية" },
    { value: "Sharqia", ar: "الشرقية" },
    { value: "Qalyubia", ar: "القليوبية" },
    { value: "Gharbia", ar: "الغربية" },
    { value: "Monufia", ar: "المنوفية" },
    { value: "Beheira", ar: "البحيرة" },
    { value: "Kafr El Sheikh", ar: "كفر الشيخ" },
    { value: "Ismailia", ar: "الإسماعيلية" },
    { value: "Port Said", ar: "بورسعيد" },
    { value: "Suez", ar: "السويس" },
    { value: "Damietta", ar: "دمياط" },
    { value: "Fayoum", ar: "الفيوم" },
    { value: "Beni Suef", ar: "بني سويف" },
    { value: "Minya", ar: "المنيا" },
    { value: "Assiut", ar: "أسيوط" },
    { value: "Sohag", ar: "سوهاج" },
    { value: "Qena", ar: "قنا" },
    { value: "Luxor", ar: "الأقصر" },
    { value: "Aswan", ar: "أسوان" },
    { value: "Red Sea", ar: "البحر الأحمر" },
    { value: "South Sinai", ar: "جنوب سيناء" },
    { value: "North Sinai", ar: "شمال سيناء" },
    { value: "Matrouh", ar: "مطروح" },
    { value: "New Valley", ar: "الوادي الجديد" },
]

export function governorateLabel(value: string | null | undefined, lang: AdminLang): string {
    if (!value) return ""
    if (lang !== "ar") return value
    const entry = GOVERNORATES.find((g) => g.value === value)
    return entry ? entry.ar : value
}
