import { Menu, X, ChevronDown, Linkedin, Facebook, Instagram, ShoppingBag, ShoppingCart, User, LogIn, UserPlus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { useSession } from "next-auth/react"
import { useCart } from "@/lib/cart/cart-context"
import { WhatsAppIcon } from "./whatsapp-icon"


export function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 80rem)")
    const closeOnDesktop = () => {
      if (desktop.matches) dialogRef.current?.close()
    }
    desktop.addEventListener("change", closeOnDesktop)
    return () => desktop.removeEventListener("change", closeOnDesktop)
  }, [])
  const { t, lang } = useLanguage()
  const { data: session, status } = useSession()
  const { totalItems } = useCart()
  const isAdmin = (session?.user as any)?.role === "ADMIN"

  const [openSections, setOpenSections] = useState<string[]>([])

  const toggleSection = (name: string) => {
    setOpenSections(prev => prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name])
  }

  const menuItems = [
    {
      name: t("nav.about"),
      subLinks: [
        { label: lang === "ar" ? "نيكسيت لاند" : "Nexit Land", href: "/about/nexit-land" },
        { label: lang === "ar" ? "شركائنا" : "Partners", href: "/about/partners" },
        { label: lang === "ar" ? "الدعم الفني" : "Tech Support", href: "/about/tech-support" },
        { label: lang === "ar" ? "فريق العمل" : "Team", href: "/about/team" },
        { label: lang === "ar" ? "تواصل معنا" : "Contact", href: "/contact" },
      ]
    },
    {
      name: t("common.resources"),
      subLinks: [
        { label: lang === "ar" ? "الصناعات والحلول" : "Industries & Solutions", href: "/resources/industries-solutions" },
        { label: lang === "ar" ? "البنية التحتية للـ IT" : "IT Infrastructure", href: "/resources/it-infrastructure" },
        { label: lang === "ar" ? "بنية تحتية متطورة" : "Advanced Infrastructure", href: "/resources/advanced-infrastructure" },
        { label: lang === "ar" ? "دراسات الحالة" : "Case Studies", href: "/resources/case-studies" },
        { label: lang === "ar" ? "أبحاث تقنية" : "Tech Insights", href: "/resources/tech-insights" },
      ]
    },
    {
      name: lang === "ar" ? "الخدمات" : "Services",
      subLinks: [
        { label: lang === "ar" ? "كل الخدمات" : "All Services", href: "/services" },
        { label: lang === "ar" ? "مسرعات الـ IT" : "IT Accelerators", href: "/services/it-accelerators" },
        { label: lang === "ar" ? "رقميات" : "Digital", href: "/services/digital" },
        { label: lang === "ar" ? "برمجيات" : "Software", href: "/services/software" },
        { label: lang === "ar" ? "معدات هاردوير" : "Hardware", href: "/services/hardware" },
        { label: lang === "ar" ? "استضافة و VPS" : "Hosting & VPS", href: "/services/hosting-vps" },
        { label: lang === "ar" ? "إدارة تكنولوجيا المعلومات" : "Managed IT", href: "/services/managed-it" },
        { label: lang === "ar" ? "طلب عرض سعر" : "Request a Quote", href: "/quotation/request" },
      ]
    },
    {
      name: t("common.tools"),
      subLinks: [
        { label: lang === "ar" ? "ربط الـ API" : "API Integrations", href: "/tools/api-integrations" },
        { label: lang === "ar" ? "إضافات وأنظمة" : "CMS Plugins", href: "/tools/cms-plugins" },
        { label: lang === "ar" ? "بوابات الدفع" : "Payment Gateways", href: "/tools/payment-gateways" },
      ]
    }
  ]

  return (
    <>
      <button
        type="button"
        onClick={() => {
          dialogRef.current?.showModal()
          scrollRef.current?.scrollTo({ top: 0, behavior: "instant" })
          setIsOpen(true)
        }}
        className="min-h-11 min-w-11 flex items-center justify-center text-foreground hover:text-[#0066FF] transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label={t("common.open_menu")}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Menu className="w-6 h-6" />
      </button>

      <dialog
        ref={dialogRef}
        aria-label={t("common.open_menu")}
        dir={lang === "ar" ? "rtl" : "ltr"}
        onClose={() => {
          setIsOpen(false)
          setOpenSections([])
        }}
        onClick={event => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
        className="mobile-navigation max-w-none overflow-hidden rounded-3xl border border-border bg-popover p-0 text-foreground shadow-2xl open:flex open:flex-col"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border ps-5 pe-3 py-2.5">
          <Image src="/nexit-logo.png" alt="Nexit Logo" width={130} height={30} loading="eager" className="h-6 w-auto object-contain dark:hidden" />
          <Image src="/nexitlogo.png" alt="Nexit Logo" width={130} height={30} loading="eager" className="hidden h-6 w-auto object-contain dark:block" />
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => dialogRef.current?.close()}
            className="grid size-11 place-items-center rounded-full border border-border hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-5" />
          </button>
        </div>
        <div ref={scrollRef} data-lenis-prevent className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-1 pb-3">
          <nav className="mb-4 flex flex-col divide-y divide-border">
            {menuItems.map((item) => (
              <div key={item.name} className="flex flex-col">
                <button
                  type="button"
                  aria-expanded={openSections.includes(item.name)}
                  onClick={() => toggleSection(item.name)}
                  className="flex min-h-12 items-center justify-between px-1 text-base font-semibold text-start hover:text-primary aria-expanded:text-primary transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {item.name}
                  <ChevronDown aria-hidden className={`size-5 transition-transform motion-reduce:transition-none ${openSections.includes(item.name) ? "rotate-180" : ""}`} />
                </button>
                {openSections.includes(item.name) && (
                  <div className="flex flex-col px-3 rounded-xl bg-muted/60 mb-2">
                    {item.subLinks.map((subLink, idx) => (
                      <Link
                        key={idx}
                        href={subLink.href}
                        onClick={() => dialogRef.current?.close()}
                        className="flex min-h-11 items-center text-sm font-medium hover:text-primary transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        {subLink.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-4">
              <Link
                href="/store"
                onClick={() => dialogRef.current?.close()}
                className="last:odd:col-span-2 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-[#0066FF] border border-border hover:bg-muted transition-colors rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <ShoppingBag className="size-4" />
                {lang === "ar" ? "المتجر" : "Store"}
              </Link>
              <Link
                href="/store/cart"
                onClick={() => dialogRef.current?.close()}
                className="last:odd:col-span-2 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-foreground border border-border hover:bg-muted transition-colors rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <ShoppingCart className="size-4" />
                {t("common.cart")}
                {totalItems > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0066FF] px-1 text-[10px] font-bold text-white">
                    {totalItems}
                  </span>
                )}
              </Link>
              {/* R3 (A2-32): account entry reflecting session
                  state. Before this, mobile navigation had no
                  login, register, profile, or admin path. */}
              {status === "authenticated" ? (
                <Link
                  href={isAdmin ? "/admin" : "/profile"}
                  onClick={() => dialogRef.current?.close()}
                  className="last:odd:col-span-2 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-foreground border border-border hover:bg-muted transition-colors rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {isAdmin ? <Image src="/favicon.png" alt="" width={18} height={18} className="h-[18px] w-[18px] rounded-full object-contain" /> : <User className="size-4" />}
                  {isAdmin ? t("store.admin_dashboard") : t("store.my_account")}
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => dialogRef.current?.close()}
                    className="last:odd:col-span-2 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-foreground border border-border hover:bg-muted transition-colors rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <LogIn className="size-4" />
                    {t("common.sign_in")}
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => dialogRef.current?.close()}
                    className="last:odd:col-span-2 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-foreground border border-border hover:bg-muted transition-colors rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <UserPlus className="size-4" />
                    {t("store.register")}
                  </Link>
                </>
              )}
            </div>
          </nav>
          <Link
            href="/services/managed-it"
            onClick={() => dialogRef.current?.close()}
            className="nexit-primary w-full"
          >
            {lang === "ar" ? "تعاقدات الشركات" : "Enterprise Support"}
          </Link>
          {/* Social Links */}
          <div className="flex justify-center gap-3 mt-3 pt-2 border-t border-border">
            <a href="https://www.linkedin.com/company/nexitsolucom" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="flex min-h-10 min-w-10 items-center justify-center text-muted-foreground hover:text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
              <Linkedin className="w-4 h-4" />
            </a>
            <a href="https://www.facebook.com/nexitsolucom/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="flex min-h-10 min-w-10 items-center justify-center text-muted-foreground hover:text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
              <Facebook className="w-4 h-4" />
            </a>
            <a href="https://www.instagram.com/nexitsolucom/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="flex min-h-10 min-w-10 items-center justify-center text-muted-foreground hover:text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
              <Instagram className="w-4 h-4" />
            </a>
            <a href="https://api.whatsapp.com/send/?phone=201031620990" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="flex min-h-10 min-w-10 items-center justify-center text-muted-foreground hover:text-primary transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
              <WhatsAppIcon className="w-4 h-4" />
            </a>
          </div>
        </div>
      </dialog>
    </>
  )
}
