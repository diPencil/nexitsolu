"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { ShoppingBag, ShoppingCart } from "lucide-react"
import { NavDropdown } from "./nav-dropdown"
import { MobileMenu } from "./mobile-menu"
import { SettingsMenu } from "./settings-menu"

import { useLanguage } from "@/lib/i18n/i18n-context"
import { useSession } from "next-auth/react"
import { useCart } from "@/lib/cart/cart-context"

export function Navbar() {
  const [isVisible, setIsVisible] = useState(true)
  const lastScrollYRef = useRef(0)
  const { data: session, status } = useSession()
  const { lang, t } = useLanguage()
  const pathname = usePathname()
  const { totalItems } = useCart()
  const [isChatActive, setIsChatActive] = useState(false)

  useEffect(() => {
    const handleChatActive = (e: any) => {
        setIsChatActive(e.detail)
    }
    window.addEventListener('nexbot-chat-active' as any, handleChatActive)
    return () => window.removeEventListener('nexbot-chat-active' as any, handleChatActive)
  }, [])

  useEffect(() => {
    setIsChatActive(false)
  }, [pathname])

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      const lastScrollY = lastScrollYRef.current

      if (currentScrollY < lastScrollY || currentScrollY < 10) {
        setIsVisible((prev) => (prev ? prev : true))
      } else if (currentScrollY > lastScrollY && currentScrollY > 100) {
        setIsVisible((prev) => (prev ? false : prev))
      }

      lastScrollYRef.current = currentScrollY
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  if (pathname?.startsWith('/admin') || pathname?.startsWith('/login') || pathname?.startsWith('/register') || pathname?.startsWith('/forgot-password') || pathname?.startsWith('/reset-password') || isChatActive) return null
  
  if (pathname?.startsWith('/profile')) {
      return (
          <nav className="profile-nav w-full bg-background/95 backdrop-blur-xl border-b border-border h-16 md:h-20 flex items-center px-3 sm:px-6">
              <div className="max-w-[1600px] mx-auto w-full flex justify-between items-center">
                  <Link href="/">
                      <Image src="/nexit-logo.png" alt="Nexit Logo" width={110} height={26} className="h-6 w-auto object-contain dark:hidden" />
                      <Image src="/nexitlogo.png" alt="Nexit Logo" width={110} height={26} className="h-6 w-auto object-contain hidden dark:block" />
                  </Link>
                  <div className="flex items-center gap-1 sm:gap-3">
                      <Link href="/store" aria-label={t("nav.back_to_store")} className="flex h-10 min-w-10 items-center justify-center gap-2 text-sm text-foreground transition-colors bg-card hover:bg-muted sm:px-4 rounded-full border border-border">
                          <ShoppingBag className="w-4 h-4" />
                          <span className="hidden sm:inline">{t("nav.back_to_store")}</span>
                      </Link>
                      <SettingsMenu />
                      <div id="profile-notification-slot" className="empty:hidden" />
                  </div>
              </div>
          </nav>
      )
  }

  // The shared header positions both rows. Keep the menu outside the curve masks.
  return (
    <nav className="public-nav" data-visible={isVisible}>
      <div className="flex items-center justify-between gap-1 py-1 sm:py-3 sm:gap-2">
        <div className="flex items-center shrink-0">
          <Link href="/">
            <Image src="/nexit-logo.png" alt="Nexit Logo" width={130} height={30} className="h-5 max-sm:max-w-[23vw] min-[360px]:h-6 md:h-8 w-auto object-contain dark:hidden" />
            <Image src="/nexitlogo.png" alt="Nexit Logo" width={130} height={30} className="h-5 max-sm:max-w-[23vw] min-[360px]:h-6 md:h-8 w-auto object-contain brightness-110 hidden dark:block" />
          </Link>
        </div>

        <div className="hidden xl:flex items-center justify-center gap-0.5 flex-auto xl:max-2xl:[&_button]:px-2">
          <NavDropdown
            title={t("nav.about")}
            items={[
              { label: t("nav.nexit_land"), href: "/about/nexit-land" },
              { label: t("nav.partners"), href: "/about/partners" },
              { label: t("nav.tech_support"), href: "/about/tech-support" },
              { label: t("nav.team"), href: "/about/team" },
              { label: t("nav.contact"), href: "/contact" },
            ]}
          />

          <NavDropdown
            title={t("common.resources")}
            items={[
              { label: t("nav.industries_solutions"), href: "/resources/industries-solutions" },
              { label: t("nav.it_infrastructure"), href: "/resources/it-infrastructure" },
              { label: t("nav.advanced_infrastructure"), href: "/resources/advanced-infrastructure" },
              { label: t("nav.case_studies"), href: "/resources/case-studies" },
              { label: t("nav.tech_insights"), href: "/resources/tech-insights" },
            ]}
          />

          <NavDropdown
            title={t("common.services")}
            items={[
              { label: t("service_order.all_services"), href: "/services" },
              { label: t("nav.it_accelerators"), href: "/services/it-accelerators" },
              { label: t("nav.digital"), href: "/services/digital" },
              { label: t("nav.software"), href: "/services/software" },
              { label: t("nav.hardware"), href: "/services/hardware" },
              { label: t("nav.hosting_vps"), href: "/services/hosting-vps" },
              { label: t("nav.request_quote"), href: "/quotation/request" },
            ]}
          />

          <NavDropdown
            title={t("common.tools")}
            items={[
              { label: t("nav.api_integrations"), href: "/tools/api-integrations" },
              { label: t("nav.cms_plugins"), href: "/tools/cms-plugins" },
              { label: t("nav.payment_gateways"), href: "/tools/payment-gateways" },
            ]}
          />

          <Link href="/store" className="px-4 py-2 text-[#0066FF] hover:opacity-80 transition-all text-sm font-bold whitespace-nowrap flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" />
            {t("nav.nexit_store")}
          </Link>
          <Link
            href="/store/cart"
            aria-label={t("common.cart")}
            className="relative px-3 py-2 text-foreground hover:text-[#0066FF] transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            <ShoppingCart className="w-5 h-5" />
            {totalItems > 0 && (
              <span className="absolute -top-0.5 inset-e-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0066FF] px-1 text-[10px] font-bold text-white">
                {totalItems}
              </span>
            )}
          </Link>
        </div>

        <div className="flex items-center justify-end gap-3 shrink-0">
          <span className="hidden xl:inline-flex">
            <SettingsMenu />
          </span>

          <Link
            href="/services/managed-it"
            className="nexit-primary nexit-primary-sm hidden sm:flex"
          >
            {t("nav.enterprise_support")}
          </Link>

          {status === "authenticated" ? (
            <div className="hidden md:flex items-center gap-2">
              {(session?.user as any)?.role === "ADMIN" ? (
                <Link href="/admin" aria-label={t("store.admin_dashboard")} title={t("store.admin_dashboard")} className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#0066FF]/10 border border-[#0066FF]/30 hover:bg-[#0066FF]/20 transition-colors shadow-[0_0_15px_rgba(0,102,255,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]/60">
                  <Image src="/favicon.png" alt="" width={28} height={28} className="h-7 w-7 rounded-full object-contain" />
                </Link>
              ) : (
                <Link href="/profile" className="flex items-center gap-2 px-4 py-2 rounded-full bg-secondary border border-border hover:bg-accent transition-all">
                  <div className="w-5 h-5 rounded-full bg-[#0066FF] flex items-center justify-center text-[10px] font-bold text-primary-foreground uppercase">
                    {session?.user?.name?.[0]}
                  </div>
                  <span className="text-sm font-medium">{lang === 'ar' ? 'حسابي' : 'Profile'}</span>
                </Link>
              )}
            </div>
          ) : null}

          <div className="flex xl:hidden items-center sm:gap-2">
            <SettingsMenu />
            <Link
              href="/store/cart"
              aria-label={t("common.cart")}
              className="relative flex min-h-11 min-w-11 items-center justify-center text-foreground hover:text-[#0066FF] transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ShoppingCart className="w-5 h-5" />
              {totalItems > 0 && (
                <span className="absolute top-0.5 inset-e-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0066FF] px-1 text-[10px] font-bold text-white">
                  {totalItems}
                </span>
              )}
            </Link>
            <MobileMenu />
          </div>
        </div>
      </div>
    </nav>
  )
}
