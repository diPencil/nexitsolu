"use client"

import { Button } from "@/components/ui/actions/button"
import { useLanguage } from "@/lib/i18n/i18n-context"

/**
 * R0 (A2-04): compact language switch for the standalone auth
 * pages, where the navbar (and its toggle) is hidden. Same pill
 * shape and labels as the navbar toggle, so nothing looks new.
 */
export function LanguageToggle({ className = "" }: { className?: string }) {
    const { lang, setLang } = useLanguage()
    return (
        <Button
            type="button"
            variant="bare"
            onClick={() => setLang(lang === "en" ? "ar" : "en")}
            aria-label={lang === "en" ? "التبديل إلى العربية" : "Switch to English"}
            className={`px-4 py-2 rounded-full border border-border text-sm font-medium hover:bg-muted transition-colors uppercase text-foreground ${className}`}
        >
            {lang === "en" ? "AR" : "EN"}
        </Button>
    )
}
