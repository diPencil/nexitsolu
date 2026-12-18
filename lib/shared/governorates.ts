/**
 * R2 (A2-28): one governorate list for registration, corporate
 * registration, and profile completion. The stored value is the
 * English name, which is what checkout shipping zones are named
 * after, so a saved governorate can preselect its zone. Labels
 * render in the active language. Legacy bilingual stored values
 * ("القاهرة (Cairo)") still resolve through the helper below.
 */
export const GOVERNORATES = [
    { value: "Cairo", ar: "القاهرة" },
    { value: "Alexandria", ar: "الإسكندرية" },
    { value: "Giza", ar: "الجيزة" },
    { value: "Port Said", ar: "بورسعيد" },
    { value: "Suez", ar: "السويس" },
    { value: "Damietta", ar: "دمياط" },
    { value: "Dakahlia", ar: "الدقهلية" },
    { value: "Sharkia", ar: "الشرقية" },
    { value: "Kaliobia", ar: "القليوبية" },
    { value: "Kafr El Sheikh", ar: "كفر الشيخ" },
    { value: "Gharbia", ar: "الغربية" },
    { value: "Menofia", ar: "المنوفية" },
    { value: "Beheira", ar: "البحيرة" },
    { value: "Ismailia", ar: "الإسماعيلية" },
    { value: "Beni Suef", ar: "بني سويف" },
    { value: "Faiyum", ar: "الفيوم" },
    { value: "Minya", ar: "المنيا" },
    { value: "Asyut", ar: "أسيوط" },
    { value: "Sohag", ar: "سوهاج" },
    { value: "Qena", ar: "قنا" },
    { value: "Luxor", ar: "الأقصر" },
    { value: "Aswan", ar: "أسوان" },
    { value: "Hurghada", ar: "الغردقة" },
    { value: "Ras Gharib", ar: "رأس غارب" },
    { value: "Safaga", ar: "سفاجا" },
    { value: "El Qusiar", ar: "القصير" },
    { value: "Marsa Alam", ar: "مرسى علم" },
    { value: "Shalateen", ar: "الشلاتين" },
    { value: "Halaib", ar: "حلايب" },
    { value: "Wadi El Gedid", ar: "الوادي الجديد" },
    { value: "Matrouh", ar: "مطروح" },
    { value: "North Sinai", ar: "شمال سيناء" },
    { value: "Sharm El Sheikh", ar: "شرم الشيخ" },
    { value: "Dahab", ar: "دهب" },
    { value: "Nuweiba", ar: "نويبع" },
    { value: "Taba", ar: "طابا" },
    { value: "Saint Catherine", ar: "سانت كاترين" },
    { value: "El Tor", ar: "الطور" },
    { value: "Ras Sedr", ar: "رأس سدر" },
] as const;

export function governorateLabel(
    value: string,
    lang: "en" | "ar"
): string {
    const match = GOVERNORATES.find((g) => g.value === value);
    if (!match) return value;
    return lang === "ar" ? match.ar : match.value;
}

/** Map any stored form (English, Arabic, or legacy bilingual) to the canonical value. */
export function resolveGovernorateValue(stored: string | null | undefined): string {
    if (!stored) return "";
    const text = stored.trim();
    const match = GOVERNORATES.find(
        (g) =>
            g.value.toLowerCase() === text.toLowerCase() ||
            g.ar === text ||
            text.includes(`(${g.value})`) ||
            text.startsWith(g.ar)
    );
    return match ? match.value : text;
}
