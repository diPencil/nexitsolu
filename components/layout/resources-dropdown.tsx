"use client"

import { ChevronDown } from "lucide-react"

import { useLanguage } from "@/lib/i18n/i18n-context"

export function ResourcesDropdown() {
  const { t } = useLanguage()
  return (
    <button className="px-4 py-2 text-foreground hover:text-foreground/80 transition-colors flex items-center gap-2">
      {t("common.resources")}
      <ChevronDown className="w-4 h-4" />
    </button>
  )
}
