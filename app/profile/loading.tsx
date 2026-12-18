"use client"

import { useLanguage } from "@/lib/i18n/i18n-context"

/**
 * R2 (A2-11): loading boundary with a bilingual status, so a
 * slow route shows progress instead of a blank page.
 */
export default function Loading() {
    const { lang, t } = useLanguage()
    return (
        <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            role="status"
            aria-live="polite"
            className="mx-auto flex min-h-[40vh] max-w-2xl flex-col items-center justify-center gap-4 px-6 py-24"
        >
            <div
                aria-hidden="true"
                className="h-10 w-10 animate-spin rounded-full border-4 border-border border-t-accent"
            />
            <p className="font-bold text-muted-foreground">
                {t("common.loading")}...
            </p>
        </div>
    )
}
