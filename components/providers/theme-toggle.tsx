"use client"

import * as React from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useLanguage } from "@/lib/i18n/i18n-context"

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const { t } = useLanguage()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => setMounted(true), [])

  // Avoid hydration mismatch, render a placeholder until client mounts
  if (!mounted) {
    return (
      <div
        className="p-2 rounded-lg border border-border w-8 h-8 shrink-0"
        aria-hidden="true"
      />
    )
  }

  const isDark = resolvedTheme === "dark"

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="p-2 rounded-lg border border-border bg-background hover:bg-accent text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none shrink-0"
      aria-label={isDark ? t("common.switch_to_light_mode") : t("common.switch_to_dark_mode")}
      title={isDark ? t("common.switch_to_light_mode") : t("common.switch_to_dark_mode")}
    >
      <div className="relative w-4 h-4">
        <Sun className="h-4 w-4 rotate-0 scale-100 transition-transform duration-200 dark:-rotate-90 dark:scale-0" />
        <Moon className="absolute top-0 left-0 h-4 w-4 rotate-90 scale-0 transition-transform duration-200 dark:rotate-0 dark:scale-100" />
      </div>
    </button>
  )
}
