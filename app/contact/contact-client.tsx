"use client"

import { useLanguage } from "@/lib/i18n/i18n-context"
import { PageHero } from "@/components/sections/page-hero"
import { PageSection } from "@/components/sections/page-section"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { motion } from "framer-motion"
import { Mail, Phone, MapPin, Send, Clock, Globe, ArrowUpRight, Zap, ShieldCheck, Headphones, MessageSquare } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Card } from "@/components/ui/data-display/card"
import { Button } from "@/components/ui/actions/button"
import { Input } from "@/components/ui/forms/input"
import { Textarea } from "@/components/ui/forms/textarea"
import Link from "next/link"
import { readPublicError } from "@/lib/shared/public-form-error"
import { WhatsAppIcon } from "@/components/layout/whatsapp-icon"


const CONTACT_FIELD =
    "w-full min-w-0 bg-bg-primary border border-border-color rounded-xl px-3 py-2 text-base sm:text-sm font-medium placeholder:text-text-secondary focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"

export default function ContactPage() {
    const { lang, t } = useLanguage()
    const isAr = lang === "ar"

    const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" })
    const [sent, setSent] = useState(false)
    const [submitting, setSubmitting] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setSubmitting(true)
        try {
            const res = await fetch("/api/contact", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form)
            });

            if (res.ok) {
                setSent(true)
                setForm({ name: "", email: "", phone: "", subject: "", message: "" })
                toast.success(lang === "ar" ? "تم إرسال رسالتك بنجاح!" : "Message sent successfully!")
            } else {
                toast.error(
                    await readPublicError(
                        res,
                        lang,
                        lang === "ar" ? "حدث خطأ أثناء الإرسال" : "Failed to send message"
                    )
                );
            }
        } catch (error) {
            toast.error(lang === "ar" ? "حدث خطأ غير متوقع" : "An unexpected error occurred");
        } finally {
            setSubmitting(false)
        }
    }

    interface ContactSubItem {
        label: string;
        value?: string;
        href?: string;
    }

    interface ContactItem {
        icon: any;
        title: string;
        items: ContactSubItem[];
        accent: string;
    }

    const contactInfo: ContactItem[] = [
        {
            icon: Phone,
            title: lang === "ar" ? "اتصل بنا" : "Call Center",
            items: [
                { label: lang === "ar" ? "فرع الغردقة" : "Hurghada HQ", value: "+201031620990", href: "tel:+201031620990" },
                { label: lang === "ar" ? "فرع القاهرة" : "Cairo Office", value: "+201003778273", href: "tel:+201003778273" }
            ],
            accent: "accent"
        },
        {
            icon: Mail,
            title: lang === "ar" ? "راسلنا" : "Electronic Mail",
            items: [
                { label: "info@nexitsolu.com", href: "mailto:info@nexitsolu.com" },
                { label: "sales@nexitsolu.com", href: "mailto:sales@nexitsolu.com" }
            ],
            accent: "blue-500"
        },
        {
            icon: MapPin,
            title: lang === "ar" ? "نطاق الخدمة" : "Operational Zone",
            items: [
                { label: lang === "ar" ? "تغطية شاملة للمحافظات" : "Nationwide Coverage" },
                { label: lang === "ar" ? "القاهرة، الغردقة، وكافة المدن" : "Cairo, Hurghada & Global" }
            ],
            accent: "emerald-500"
        },
        {
            icon: Clock,
            title: lang === "ar" ? "ساعات العمل" : "Live Availability",
            items: [
                { label: lang === "ar" ? "على مدار الأسبوع" : "7 Days a week" },
                { label: lang === "ar" ? "24 ساعة يومياً" : "24/7 Deployment" }
            ],
            accent: "amber-500"
        },
    ]

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="bg-bg-primary min-h-screen text-text-primary overflow-hidden">
            <PageHero
                title={lang === "ar" ? "تواصل مع الخبراء" : "Contact the Core"}
                subtitle={lang === "ar" ? "نحن هنا للإجابة على كل استفساراتك ومساعدتك في بناء مستقبلك الرقمي." : "Initialize a direct link to our expert consultants and start your digital evolution."}
            />

            {/* Tactical Contact Hub */}
            <PageSection className="pb-12!">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 md:gap-10 pt-16">
                    {contactInfo.map((item, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                        >
                            <Card className="group p-10 rounded-[3rem] bg-bg-secondary/20 border-2 border-border-color hover:border-accent/40 transition-all duration-700 hover:shadow-4xl relative overflow-hidden h-full">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full blur-3xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />
                                
                                <div className={`w-16 h-16 rounded-2xl bg-bg-primary border-2 border-border-color flex items-center justify-center mb-8 group-hover:bg-accent group-hover:text-white transition-all duration-700 group-hover:scale-110 group-hover:-rotate-12`}>
                                    <item.icon className="w-8 h-8 text-accent group-hover:text-white transition-colors" />
                                </div>
                                
                                <h3 className="text-xl font-black text-text-primary mb-6 uppercase tracking-tighter group-hover:text-accent transition-colors">{item.title}</h3>
                                
                                <div className="space-y-4">
                                    {item.items.map((subItem, j) => (
                                        <div key={j} className="text-sm font-bold tracking-tight">
                                            {'href' in subItem ? (
                                                <a
                                                    href={subItem.href}
                                                    className="group/link flex flex-col items-start gap-1 hover:opacity-80 transition-opacity"
                                                >
                                                    <span className="text-text-secondary opacity-60 text-[10px] uppercase tracking-widest">{subItem.label}</span>
                                                    <span className="text-accent text-lg font-black tracking-tighter" dir="ltr">
                                                        {subItem.value || subItem.label}
                                                    </span>
                                                </a>
                                            ) : (
                                                <div className="flex flex-col items-start gap-1">
                                                    <span className="text-text-secondary opacity-60 text-[10px] uppercase tracking-widest">{subItem.label}</span>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        </motion.div>
                    ))}
                </div>
            </PageSection>

            {/* Strategic Information Split */}
            <PageSection className="bg-bg-secondary/30 border-y border-border-color py-10! sm:py-14! px-4! sm:px-6!">
                <div className="mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
                     {/* Communication Side */}
                     <div className="min-w-0 order-2 lg:order-1">
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                        >
                            <h2 className="text-3xl sm:text-4xl xl:text-5xl font-bold text-text-primary mb-3 ltr:tracking-tight leading-tight">
                                {lang === "ar" ? "دعنا نبني " : "Let's build "}<br/>
                                <span className="text-accent">{lang === "ar" ? "مستقبلك الرقمي" : "your digital future"}</span>
                            </h2>
                            <p className="text-sm sm:text-base text-text-secondary leading-relaxed mb-6 max-w-xl">
                                {lang === "ar"
                                    ? "فريق نكسيت يضم خبراء متخصصين مستعدون للإجابة على كل أسئلتك وتقديم أفضل الحلول التقنية المناسبة لمشروعك."
                                    : "The Nexit engine is manned by domain specialists ready to decode your technical requirements and deploy the optimal enterprise-grade solutions."}
                            </p>

                            <div className="space-y-3">
                                {[
                                    { icon: Mail, label: lang === 'ar' ? "أرسل بريداً إلكترونياً" : "Direct Transmission", val: "info@nexitsolu.com", href: "mailto:info@nexitsolu.com" },
                                    { icon: MessageSquare, label: lang === 'ar' ? "تواصل عبر واتساب" : "WhatsApp Priority", val: "+201031620990", href: "https://wa.me/201031620990" }
                                ].map((action, idx) => (
                                    <Link key={idx} href={action.href} className="group/action block">
                                        <div className="flex items-center gap-3 p-3 sm:p-4 rounded-2xl bg-bg-primary border border-border-color group-hover/action:border-accent transition-all duration-700">
                                            <div className="size-10 shrink-0 rounded-xl bg-accent/5 flex items-center justify-center text-accent group-hover/action:bg-accent group-hover/action:text-white transition-all duration-700">
                                                <action.icon className="size-5" />
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-xs font-medium text-text-secondary">{action.label}</span>
                                                <span className="text-sm sm:text-base font-semibold text-text-primary" dir="ltr">{action.val}</span>
                                            </div>
                                            <ArrowUpRight className="ms-auto size-4 text-text-secondary rtl:-scale-x-100 group-hover/action:text-accent group-hover/action:opacity-100 group-hover/action:translate-x-1 group-hover/action:-translate-y-1 transition-all" />
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </motion.div>
                    </div>

                    {/* Secure Form Side */}
                    <div className="relative min-w-0 order-1 lg:order-2">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            viewport={{ once: true }}
                        >
                            <Card className="gap-5 p-4 sm:p-6 lg:p-7 border-border-color bg-card shadow-lg relative overflow-hidden rounded-2xl sm:rounded-3xl">
                                <div className="absolute top-0 right-0 w-80 h-80 bg-accent/5 rounded-full blur-[120px] pointer-events-none" />

                                {sent ? (
                                    <div role="status" className="text-center py-6 space-y-5 flex flex-col items-center">
                                        <motion.div
                                            initial={{ scale: 0.5, opacity: 0 }}
                                            animate={{ scale: 1, opacity: 1 }}
                                            className="size-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto border-2 border-emerald-500/20 shadow-4xl relative"
                                        >
                                            <Send className="size-8 text-emerald-500 relative z-10" />
                                        </motion.div>
                                        <div className="space-y-4">
                                            <h3 className="text-2xl font-bold text-text-primary">
                                                {isAr ? "تم الإرسال بنجاح!" : "Signal Locked!"}
                                            </h3>
                                            <p className="text-text-secondary text-base max-w-sm mx-auto leading-relaxed">
                                                {isAr ? "سيتواصل معك فريقنا في أقرب وقت ممكن." : "Your data has been successfully transmitted. A consultant will reach out shortly."}
                                            </p>
                                        </div>
                                        <Button onClick={() => setSent(false)}>
                                            {isAr ? "إرسال رسالة أخرى" : "New Transmission"}
                                        </Button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="space-y-1">
                                            <span className="text-accent text-xs font-semibold ltr:tracking-wide">{isAr ? "تواصل معي" : "Secure Inbound Channel"}</span>
                                            <h2 className="text-xl sm:text-2xl font-bold text-text-primary ltr:tracking-tight">
                                                {isAr ? "أرسل رسالة" : "Send Intel"}
                                            </h2>
                                        </div>

                                        <form id="contact-form" onSubmit={handleSubmit} className="space-y-4 relative z-10 scroll-mt-32">
                                            <div className="grid sm:grid-cols-2 gap-4">
                                                <div className="min-w-0 space-y-1.5">
                                                    <label htmlFor="contact-name" className="block text-xs font-semibold text-text-primary">{isAr ? "الاسم" : "Full Name"} <span className="text-accent">*</span></label>
                                                    <Input id="contact-name" autoComplete="name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder={isAr ? "اسمك الكامل" : "Your full name"} className={`${CONTACT_FIELD} h-11`} />
                                                </div>
                                                <div className="min-w-0 space-y-1.5">
                                                    <label htmlFor="contact-email" className="block text-xs font-semibold text-text-primary">{isAr ? "البريد الإلكتروني" : "Email"} <span className="text-accent">*</span></label>
                                                    <Input id="contact-email" autoComplete="email" required type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder={isAr ? "بريدك الإلكتروني" : "you@example.com"} className={`${CONTACT_FIELD} h-11`} />
                                                </div>
                                            </div>

                                            <div className="grid sm:grid-cols-2 gap-4">
                                                <div className="min-w-0 space-y-1.5">
                                                    <label htmlFor="contact-phone" className="block text-xs font-semibold text-text-primary">{t("common.phone")}</label>
                                                    <Input id="contact-phone" autoComplete="tel" type="tel" dir="ltr" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+20 1xx xxx xxxx" className={`${CONTACT_FIELD} h-11 text-start`} />
                                                </div>
                                                <div className="min-w-0 space-y-1.5">
                                                    <label htmlFor="contact-subject" className="block text-xs font-semibold text-text-primary">{isAr ? "الموضوع" : "Subject"}</label>
                                                    <Input id="contact-subject" value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder={isAr ? "موضوع رسالتك" : "What is this about?"} className={`${CONTACT_FIELD} h-11`} />
                                                </div>
                                            </div>

                                            <div className="min-w-0 space-y-1.5">
                                                <label htmlFor="contact-message" className="block text-xs font-semibold text-text-primary">{isAr ? "الرسالة" : "Message"} <span className="text-accent">*</span></label>
                                                <Textarea
                                                    id="contact-message"
                                                    required
                                                    rows={3}
                                                    value={form.message}
                                                    onChange={e => setForm({ ...form, message: e.target.value })}
                                                    placeholder={isAr ? "كيف يمكننا مساعدتك؟" : "Describe your project scale and goals..."}
                                                    className={`${CONTACT_FIELD} block min-h-24 resize-y`}
                                                />
                                            </div>

                                            <Button disabled={submitting} type="submit" className="w-full">
                                                {submitting ? (isAr ? "جاري الإرسال..." : "Transmitting...") : (isAr ? "إرسال الرسالة" : "Blast Transmission")}
                                            </Button>
                                        </form>
                                    </>
                                )}
                            </Card>
                        </motion.div>
                    </div>
                </div>
            </PageSection>

            <NexBotAI />
        </main>
    )
}
