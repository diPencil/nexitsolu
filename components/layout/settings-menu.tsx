"use client"

import * as React from "react"
import { Check, Moon, Settings, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useLanguage } from "@/lib/i18n/i18n-context"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/overlays/dropdown-menu"

export function SettingsMenu() {
  const { resolvedTheme, setTheme } = useTheme()
  const { lang, setLang } = useLanguage()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => setMounted(true), [])

  const isDark = mounted && resolvedTheme === "dark"
  const isAr = lang === "ar"

  const itemClassName = (selected: boolean) =>
    `group cursor-pointer rounded-xl px-2 py-2 hover:bg-[#0066FF] hover:text-white hover:[&_svg]:text-white focus:bg-[#0066FF] focus:text-white focus:[&_svg]:text-white${
      selected ? " bg-[#0066FF] text-white" : ""
    }`
  const iconClassName = (selected: boolean) =>
    `h-4 w-4 group-hover:text-white group-focus:text-white${
      selected ? " text-white" : " opacity-70"
    }`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={isAr ? "الإعدادات" : "Settings"}
          title={isAr ? "الإعدادات" : "Settings"}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Settings className="h-[18px] w-[18px]" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-44 rounded-2xl p-2">
        <DropdownMenuLabel className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {isAr ? "المظهر" : "Appearance"}
        </DropdownMenuLabel>
        <DropdownMenuItem
          onSelect={() => setTheme("light")}
          className={itemClassName(mounted && !isDark)}
          aria-current={!isDark ? "true" : undefined}
        >
          <Sun className={iconClassName(mounted && !isDark)} />
          <span className="flex-1">{isAr ? "فاتح" : "Light"}</span>
          {mounted && !isDark ? <Check className="h-4 w-4 text-white" /> : null}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => setTheme("dark")}
          className={itemClassName(isDark)}
          aria-current={isDark ? "true" : undefined}
        >
          <Moon className={iconClassName(isDark)} />
          <span className="flex-1">{isAr ? "داكن" : "Dark"}</span>
          {isDark ? <Check className="h-4 w-4 text-white" /> : null}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {isAr ? "اللغة" : "Language"}
        </DropdownMenuLabel>
        <DropdownMenuItem
          onSelect={() => setLang("en")}
          className={itemClassName(!isAr)}
          aria-current={!isAr ? "true" : undefined}
        >
          <span className="flex-1">English</span>
          {!isAr ? <Check className="h-4 w-4 text-white" /> : null}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => setLang("ar")}
          className={itemClassName(isAr)}
          aria-current={isAr ? "true" : undefined}
        >
          <span className="flex-1">العربية</span>
          {isAr ? <Check className="h-4 w-4 text-white" /> : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
