"use client"

import { useLanguage } from "@/lib/i18n/i18n-context"

// R3 (A2-33): first focusable element on every page, so keyboard
// users skip the topbar and navbar. The layout wrapper is a div
// and each page keeps its own single main landmark; this link
// targets that content region by id.
export function SkipLink() {
  const { t } = useLanguage()
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:inset-s-3 focus:z-[100] focus:rounded-full focus:bg-[#0066FF] focus:px-5 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:outline-none focus:ring-2 focus:ring-ring"
    >
      {t("common.skip_to_content")}
    </a>
  )
}
