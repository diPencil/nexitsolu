"use client"

import Link from "next/link"
import Image from "next/image"
import { Facebook, Twitter, Linkedin, Instagram, ArrowRight, Mail, Phone, MapPin, HeartHandshake } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { Input } from "@/components/ui/forms/input"
import { Button } from "@/components/ui/actions/button"
import { WhatsAppIcon } from "./whatsapp-icon"


export function Footer() {
    const { t, lang } = useLanguage()
    const pathname = usePathname()
    const [newsletterEmail, setNewsletterEmail] = useState("")
    const [newsletterStatus, setNewsletterStatus] = useState<"idle" | "sending" | "done" | "error">("idle")

    const submitNewsletter = async (e: React.FormEvent) => {
        e.preventDefault()
        const email = newsletterEmail.trim()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || newsletterStatus === "sending") {
            setNewsletterStatus("error")
            return
        }
        setNewsletterStatus("sending")
        try {
            const res = await fetch("/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: "Newsletter subscriber",
                    email,
                    subject: "Newsletter",
                    message: `Newsletter subscription request for ${email}`,
                }),
            })
            if (!res.ok) throw new Error("newsletter failed")
            setNewsletterStatus("done")
            setNewsletterEmail("")
        } catch {
            setNewsletterStatus("error")
        }
    }

    if (pathname?.startsWith('/admin')) return null
    
    // Pages that should show the mini footer instead of the full giant footer
    const isAuthPage = pathname?.startsWith('/login') || pathname?.startsWith('/register') || pathname?.startsWith('/forgot-password') || pathname?.startsWith('/reset-password') || pathname?.startsWith('/profile') || pathname?.startsWith('/nexbot')

    if (isAuthPage) {
        return (
            <footer className={`bg-background border-t border-border py-6 px-6 ${pathname?.startsWith('/nexbot') ? 'hidden md:block' : ''}`}>
                <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
                    <div>{lang === 'ar' ? 'نيكسيت سوليوشنز © ٢٠٢٦ - جميع الحقوق محفوظة' : `Nexit Solutions © ${new Date().getFullYear()}, Engineering Excellence. All Rights Reserved.`}</div>
                    <a 
                        href="https://dipencil.com/" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="hover:text-primary transition-colors"
                    >
                        <span className="inline-flex items-center gap-1.5">
                            <span>{lang === "ar" ? "NexIT Solutions مدعوم بواسطة" : "NexIT Solutions Powered by"}</span>
                            <Image src="/pencil-logo.png" alt="Pencil Studio" width={452} height={86} className="h-[14px] w-auto object-contain dark:brightness-0 dark:invert" />
                        </span>
                    </a>
                </div>
            </footer>
        )
    }

    return (
        <footer className="bg-background border-t border-border pt-20 pb-10 px-6">
            <div className="max-w-7xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-20">
                    {/* Column 1: About */}
                    <div className="space-y-6">
                        <Image src="/nexit-logo.png" alt="Nexit Logo" width={130} height={30} className="h-8 w-auto object-contain dark:hidden" />
                        <Image src="/nexitlogo.png" alt="Nexit Logo" width={130} height={30} className="h-8 w-auto object-contain brightness-110 hidden dark:block" />
                        <p className="text-muted-foreground text-sm leading-relaxed max-w-xs">
                            {t("footer.description")}
                        </p>
                        <div className="flex gap-4">
                            <a href="https://www.linkedin.com/company/nexitsolucom" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border hover:border-primary/50 hover:bg-accent transition-all text-muted-foreground hover:text-foreground">
                                <Linkedin className="h-4 w-4" />
                            </a>
                            <a href="https://www.facebook.com/nexitsolucom/" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border hover:border-primary/50 hover:bg-accent transition-all text-muted-foreground hover:text-foreground">
                                <Facebook className="h-4 w-4" />
                            </a>
                            <a href="https://www.instagram.com/nexitsolucom/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border hover:border-primary/50 hover:bg-accent transition-all text-muted-foreground hover:text-foreground">
                                <Instagram className="h-4 w-4" />
                            </a>
                            <a href="https://api.whatsapp.com/send/?phone=201031620990" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border hover:border-primary/50 hover:bg-accent transition-all text-muted-foreground hover:text-foreground">
                                <WhatsAppIcon className="h-4 w-4" />
                            </a>
                        </div>
                        <a
                            href="https://dipencil.com/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1.5 pt-1 text-[11px] text-muted-foreground hover:text-primary transition-colors"
                        >
                            <HeartHandshake className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span>{lang === "ar" ? "NexIT Solutions مدعوم بواسطة" : "NexIT Solutions Powered by"}</span>
                            <Image src="/pencil-logo.png" alt="Pencil Studio" width={452} height={86} className="h-4 w-auto object-contain dark:brightness-0 dark:invert" />
                        </a>
                    </div>

                    {/* Column 2: Quick Links */}
                    <div className="space-y-6">
                        <h4 className="text-foreground font-semibold uppercase tracking-wider text-xs">{t("footer.columns.links")}</h4>
                        <ul className="space-y-1">
                            <li><Link href="/" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "الرئيسية" : "Home"}</Link></li>
                            <li><Link href="/about/nexit-land" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "من نحن" : "About Nexit"}</Link></li>
                            <li><Link href="/about/team" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "فريقنا" : "Our Team"}</Link></li>
                            <li><Link href="/about/partners" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "شركاؤنا" : "Partners"}</Link></li>
                            <li><Link href="/resources/case-studies" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "دراسات الحالة" : "Case Studies"}</Link></li>
                            <li><Link href="/contact" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "تواصل معنا" : "Contact Us"}</Link></li>
                        </ul>
                    </div>

                    {/* Column 3: Services */}
                    <div className="space-y-6">
                        <h4 className="text-foreground font-semibold uppercase tracking-wider text-xs">{t("footer.columns.services_footer")}</h4>
                        <ul className="space-y-1">
                            <li><Link href="/services" className="text-muted-foreground hover:text-primary transition-colors text-sm">{t("service_order.all_services")}</Link></li>
                            <li><Link href="/services/it-accelerators" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "خدمات IT" : "IT Accelerators"}</Link></li>
                            <li><Link href="/services/digital" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "الخدمات الرقمية" : "Digital Services"}</Link></li>
                            <li><Link href="/services/software" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "تطوير البرمجيات" : "Software Development"}</Link></li>
                            <li><Link href="/services/hardware" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "الأجهزة والحلول" : "Hardware Solutions"}</Link></li>
                            <li><Link href="/services/hosting-vps" className="text-muted-foreground hover:text-primary transition-colors text-sm">{lang === "ar" ? "الاستضافة وVPS" : "Hosting & VPS"}</Link></li>
                            <li><Link href="/services/managed-it" className="text-muted-foreground hover:text-primary transition-colors text-sm">{t("service_order.categories.managed_it")}</Link></li>
                        </ul>
                    </div>

                    {/* Column 4: Newsletter + Contact */}
                    <div className="space-y-6">
                        <h4 className="text-foreground font-semibold uppercase tracking-wider text-xs">{t("footer.newsletter.title")}</h4>
                        <form onSubmit={submitNewsletter} className="relative group" noValidate>
                            <label htmlFor="footer-newsletter-email" className="sr-only">
                                {t("footer.newsletter.placeholder")}
                            </label>
                            <Input
                                variant="bare"
                                id="footer-newsletter-email"
                                type="email"
                                autoComplete="email"
                                value={newsletterEmail}
                                onChange={(e) => setNewsletterEmail(e.target.value)}
                                placeholder={t("footer.newsletter.placeholder")}
                                className="w-full bg-input/50 border border-border rounded-full py-3 px-6 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary transition-colors"
                                style={{ borderRadius: "9999px" }}
                                dir="ltr"
                            />
                            <Button
                                type="submit"
                                variant="bare"
                                disabled={newsletterStatus === "sending"}
                                aria-label={t("footer.newsletter.button")}
                                className={`absolute top-1/2 -translate-y-1/2 p-2 bg-primary rounded-full text-primary-foreground hover:bg-primary/90 transition-all disabled:opacity-50 ${lang === "ar" ? "left-1.5" : "right-1.5"}`}
                            >
                                <ArrowRight className={`h-4 w-4 ${lang === "ar" ? "rotate-180" : ""}`} />
                            </Button>
                        </form>
                        {newsletterStatus === "done" && (
                            <p role="status" className="text-xs text-muted-foreground">{t("footer.newsletter.success")}</p>
                        )}
                        {newsletterStatus === "error" && (
                            <p role="alert" className="text-xs text-destructive">{t("footer.newsletter.error")}</p>
                        )}
                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{t("footer.rights")} &copy; {new Date().getFullYear()}</p>

                        {/* Quick Contact Icons */}
                        <div className="space-y-3 pt-2 border-t border-border">
                            <h4 className="text-foreground font-semibold uppercase tracking-wider text-xs">{lang === "ar" ? "تواصل سريع" : "Quick Contact"}</h4>
                            <div className="flex items-center gap-3">
                                <a href="mailto:info@nexitsolu.com" aria-label="info@nexitsolu.com" title="info@nexitsolu.com" className="flex min-h-10 min-w-10 items-center justify-center rounded-full border border-border hover:border-primary hover:bg-primary/10 transition-all text-muted-foreground hover:text-primary">
                                    <Mail className="w-4 h-4" />
                                </a>
                                <a href="tel:+201031620990" title={lang === "ar" ? "فرع الغردقة: +201031620990" : "Hurghada Branch: +201031620990"} className="p-2 rounded-full border border-border hover:border-primary hover:bg-primary/10 transition-all text-muted-foreground hover:text-primary">
                                    <Phone className="w-4 h-4" />
                                </a>
                                <a href="/contact" title={lang === "ar" ? "فروع القاهرة والغردقة" : "Cairo & Hurghada Branches"} className="p-2 rounded-full border border-border hover:border-primary hover:bg-primary/10 transition-all text-muted-foreground hover:text-primary">
                                    <MapPin className="w-4 h-4" />
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="pt-10 border-t border-border flex flex-col md:flex-row justify-between items-center gap-4 text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
                    <div>Nexit Solutions, Engineering Excellence</div>
                    <div className="flex flex-wrap gap-x-8 gap-y-4 justify-center md:justify-end">
                        <Link href="/privacy" className="hover:text-foreground transition-colors">{lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy Policy'}</Link>
                        <Link href="/terms" className="hover:text-foreground transition-colors">{lang === 'ar' ? 'شروط الخدمة' : 'Terms of Service'}</Link>
                    </div>
                </div>
            </div>
        </footer>
    )
}

