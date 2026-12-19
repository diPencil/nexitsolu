import { Menu, X, Linkedin, Facebook, Instagram, ShoppingBag, ShoppingCart, User, LogIn, UserPlus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { useSession } from "next-auth/react"
import { useCart } from "@/lib/cart/cart-context"
import { WhatsAppIcon } from "./whatsapp-icon"


export function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const openButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isOpen) return
    closeButtonRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false)
        openButtonRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen])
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
        ref={openButtonRef}
        type="button"
        onClick={() => setIsOpen(true)}
        className="min-h-11 min-w-11 flex items-center justify-center text-foreground hover:text-[#0066FF] transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label={t("common.open_menu")}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        <Menu className="w-6 h-6" />
      </button>

      {/* Ultra-Compact White Floating Menu */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("common.open_menu")}
        aria-hidden={!isOpen}
        className={`fixed inset-0 z-50 transition-all duration-500 ease-in-out ${isOpen ? "visible opacity-100" : "invisible opacity-0"
          }`}
      >
        {/* Backdrop - lighter for a cleaner look */}
        <div
          className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
          onClick={() => setIsOpen(false)}
        />

        <div className="absolute inset-x-8 top-6 flex flex-col gap-2 max-w-[260px] mx-auto">
          {/* 1. Logo Pill */}
          <div
            className={`bg-popover border border-border rounded-[18px] px-4 py-2 flex justify-between items-center shadow-lg transition-all duration-500 transform ${isOpen ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"
              }`}
          >
            <Image src="/nexit-logo.png" alt="Nexit Logo" width={60} height={14} className="h-3.5 w-auto object-contain dark:hidden" />
            <Image src="/nexitlogo.png" alt="Nexit Logo" width={60} height={14} className="h-3.5 w-auto object-contain brightness-110 hidden dark:block" />
            <button
              ref={closeButtonRef}
              type="button"
              aria-label={t("common.close")}
              onClick={() => {
                setIsOpen(false)
                openButtonRef.current?.focus()
              }}
              className="min-h-10 min-w-10 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 2. Content Card */}
          <div
            className={`bg-popover rounded-[22px] p-5 shadow-xl border border-border transition-all duration-500 delay-100 transform overflow-y-auto max-h-[70vh] ${isOpen ? "translate-y-0 opacity-100 scale-100" : "-translate-y-2 opacity-0 scale-95"
              }`}
            dir={lang === "ar" ? "rtl" : "ltr"}
          >
            <nav className="flex flex-col gap-4 mb-6">
              {menuItems.map((item) => (
                <div key={item.name} className="flex flex-col gap-2">
                  <button
                    type="button"
                    aria-expanded={openSections.includes(item.name)}
                    onClick={() => toggleSection(item.name)}
                    className="flex min-h-10 items-center justify-between text-xs font-bold text-foreground uppercase tracking-widest text-start transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {item.name}
                    <span className="text-muted-foreground font-normal">{openSections.includes(item.name) ? "-" : "+"}</span>
                  </button>
                  {openSections.includes(item.name) && (
                    <div className="flex flex-col gap-1 px-2 border-s border-border mt-1 mb-2">
                      {item.subLinks.map((subLink, idx) => (
                        <Link
                          key={idx}
                          href={subLink.href}
                          onClick={() => setIsOpen(false)}
                          className="flex min-h-10 items-center text-xs font-medium text-muted-foreground hover:text-primary uppercase tracking-wider transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                          {subLink.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              <div className="flex flex-col gap-2 border-t pt-4 border-border">
                <Link
                  href="/store"
                  onClick={() => setIsOpen(false)}
                  className="flex min-h-10 items-center gap-2 text-xs font-bold text-[#0066FF] hover:text-foreground uppercase tracking-widest transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <ShoppingBag className="w-3 h-3" />
                  {lang === "ar" ? "المتجر" : "Store"}
                </Link>
                <Link
                  href="/store/cart"
                  onClick={() => setIsOpen(false)}
                  className="flex min-h-10 items-center gap-2 text-xs font-bold text-foreground hover:text-[#0066FF] uppercase tracking-widest transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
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
                    onClick={() => setIsOpen(false)}
                    className="flex min-h-10 items-center gap-2 text-xs font-bold text-foreground hover:text-[#0066FF] uppercase tracking-widest transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {isAdmin ? <Image src="/favicon.png" alt="" width={18} height={18} className="h-[18px] w-[18px] rounded-full object-contain" /> : <User className="w-3.5 h-3.5" />}
                    {isAdmin ? t("store.admin_dashboard") : t("store.my_account")}
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={() => setIsOpen(false)}
                      className="flex min-h-10 items-center gap-2 text-xs font-bold text-foreground hover:text-[#0066FF] uppercase tracking-widest transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      {t("common.sign_in")}
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setIsOpen(false)}
                      className="flex min-h-10 items-center gap-2 text-xs font-bold text-foreground hover:text-[#0066FF] uppercase tracking-widest transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {t("store.register")}
                    </Link>
                  </>
                )}
              </div>
            </nav>

            <Link
              href="/services/managed-it"
              onClick={() => setIsOpen(false)}
              className="flex min-h-11 items-center justify-center gap-2 w-full py-2.5 bg-foreground text-background rounded-full font-bold text-[10px] uppercase tracking-widest hover:bg-foreground/90 transition-colors shadow-sm mb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <div className="w-3 h-3 rounded-full border border-white/20 flex items-center justify-center">
                <div className="w-1 h-1 bg-[#0066FF] rounded-full" />
              </div>
              {lang === "ar" ? "تعاقدات الشركات" : "Enterprise Support"}
            </Link>

            {/* Social Links */}
            <div className="flex justify-center gap-4 pt-4 border-t border-border">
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
        </div>
      </div>
    </>
  )
}
