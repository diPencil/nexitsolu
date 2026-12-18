import type { Metadata } from "next";
import en from "@/locales/en.json";
import ar from "@/locales/ar.json";

/**
 * R1 (A2-06): one operational domain identity for SEO and
 * metadata. nexitsolu.com is the domain the business actually
 * uses (contact emails, invoice documents, home canonical);
 * the old nexit-solutions.com references conflicted with it.
 * Every metadataBase, canonical, sitemap, robots, and JSON-LD
 * URL is built from this constant so they cannot drift apart.
 */
export const SITE_URL = "https://nexitsolu.com";

function lookup(bundle: unknown, path: string): string {
    let node: unknown = bundle;
    for (const key of path.split(".")) {
        if (!node || typeof node !== "object") return "";
        node = (node as Record<string, unknown>)[key];
    }
    return typeof node === "string" ? node : "";
}

/**
 * Per-page metadata from the existing bilingual locale copy
 * (hero title and subtitle keys), so English and Arabic stay in
 * parity with what the page itself shows and no new marketing
 * claim is invented. Language is client-side only today, so the
 * canonical and hreflang URLs are the same for both languages;
 * the Arabic title and description ride along as meta entries
 * until locale URLs exist (A2-12, later phase).
 */
export function localizedPageMetadata(
    path: string,
    titleKey: string,
    descriptionKey: string
): Metadata {
    const titleEn = lookup(en, titleKey);
    const titleAr = lookup(ar, titleKey);
    const descriptionEn = lookup(en, descriptionKey) || titleEn;
    const descriptionAr = lookup(ar, descriptionKey) || titleAr;
    const url = `${SITE_URL}${path}`;
    return {
        title: titleEn,
        description: descriptionEn,
        alternates: {
            canonical: url,
            languages: { "en-US": url, "ar-EG": url },
        },
        openGraph: {
            title: `${titleEn} | NexIT Solutions`,
            description: descriptionEn,
            url,
            siteName: "NexIT Solutions",
            locale: "en_US",
            alternateLocale: ["ar_EG"],
            type: "website",
            images: [{ url: "/The-Nexit-Story.jpg", alt: titleEn }],
        },
        twitter: {
            card: "summary_large_image",
            title: `${titleEn} | NexIT Solutions`,
            description: descriptionEn,
            images: ["/The-Nexit-Story.jpg"],
        },
        other: {
            "title:ar": titleAr,
            "description:ar": descriptionAr,
        },
    };
}

/** Explicit bilingual metadata for pages without locale hero keys. */
export function bilingualPageMetadata(
    path: string,
    titleEn: string,
    titleAr: string,
    descriptionEn: string,
    descriptionAr: string
): Metadata {
    const url = `${SITE_URL}${path}`;
    return {
        title: titleEn,
        description: descriptionEn,
        alternates: {
            canonical: url,
            languages: { "en-US": url, "ar-EG": url },
        },
        openGraph: {
            title: `${titleEn} | NexIT Solutions`,
            description: descriptionEn,
            url,
            siteName: "NexIT Solutions",
            locale: "en_US",
            alternateLocale: ["ar_EG"],
            type: "website",
            images: [{ url: "/The-Nexit-Story.jpg", alt: titleEn }],
        },
        twitter: {
            card: "summary_large_image",
            title: `${titleEn} | NexIT Solutions`,
            description: descriptionEn,
            images: ["/The-Nexit-Story.jpg"],
        },
        other: {
            "title:ar": titleAr,
            "description:ar": descriptionAr,
        },
    };
}
