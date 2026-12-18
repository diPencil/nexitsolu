// R3 (A2-36): store category labels in one place. The same map
// was duplicated on the home page and the product page; the
// database Category rows remain the source for which categories
// exist, this map only labels the known slugs bilingually.
export const STORE_CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
    "workstations": { ar: "أجهزة العمل", en: "Workstations" },
    "laptops": { ar: "لابتوب", en: "Laptops" },
    "accessories": { ar: "ملحقات", en: "Accessories" },
    "networking": { ar: "شبكات", en: "Networking" },
    "software": { ar: "برمجيات", en: "Software" },
    "pcs": { ar: "أجهزة كمبيوتر", en: "PCS" },
}
