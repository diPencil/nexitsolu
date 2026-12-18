"use client"

import Link from "next/link"
import { useEffect } from "react"
import { useLanguage } from "@/lib/i18n/i18n-context"

/**
 * R2 (A2-11): route error boundary with retry, so one bad
 * payload no longer white-screens a whole surface.
 */
export default function ErrorBoundary({
    error,
    reset,
}: {
    error: Error & { digest?: string }
    reset: () => void
}) {
    const { lang, t } = useLanguage()
    useEffect(() => {
        console.error("Route error boundary:", error)
    }, [error])
    return (
        <div
            dir={lang === "ar" ? "rtl" : "ltr"}
            role="alert"
            className="mx-auto flex min-h-[50vh] max-w-2xl flex-col items-center justify-center px-6 py-24 text-center"
        >
            <h1 className="text-2xl font-black text-foreground">
                {t("common.error_title")}
            </h1>
            <p className="mt-3 text-muted-foreground">
                {t("common.error_body")}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                    type="button"
                    onClick={reset}
                    className="rounded-full bg-accent px-6 py-3 font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                    {t("common.try_again")}
                </button>
                <Link
                    href="/"
                    className="rounded-full border border-border px-6 py-3 font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                    {t("common.back_home")}
                </Link>
            </div>
        </div>
    )
}
