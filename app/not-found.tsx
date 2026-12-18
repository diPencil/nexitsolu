"use client"

import Link from "next/link"
import { useLanguage } from "@/lib/i18n/i18n-context"

/**
 * R2 (A2-11): branded bilingual 404 inside the site chrome,
 * instead of the default unbranded Next page with no navigation.
 */
export default function NotFound() {
    const { lang, t } = useLanguage()
    return (
        <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-center justify-center px-6 py-24 text-center"
        >
            <p className="text-6xl font-black text-accent">404</p>
            <h1 className="mt-4 text-2xl font-black text-foreground">
                {t("common.not_found_title")}
            </h1>
            <p className="mt-3 text-muted-foreground">
                {t("common.not_found_body")}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link
                    href="/"
                    className="rounded-full bg-accent px-6 py-3 font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                    {t("common.back_home")}
                </Link>
                <Link
                    href="/store"
                    className="rounded-full border border-border px-6 py-3 font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                    {t("nav.store")}
                </Link>
            </div>
        </div>
    )
}
