"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useSession } from "next-auth/react"
import { motion } from "framer-motion"
import {
    Send,
    CheckCircle2,
    Loader2,
    Building2,
    User,
    Mail,
    Phone,
    MessageSquare,
    Search,
    ArrowLeft,
    Zap,
    Globe,
    ShieldCheck,
    Wallet,
    CalendarClock,
    PackageCheck,
} from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import Link from "next/link"
import { Card } from "@/components/ui/data-display/card"
import { Input } from "@/components/ui/forms/input"
import { Textarea } from "@/components/ui/forms/textarea"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { readPublicError } from "@/lib/shared/public-form-error"
import { SERVICE_CATEGORIES, findService } from "@/lib/shared/service-catalog"

const FIELD_CLASS =
    "w-full bg-bg-primary border-2 border-border-color rounded-2xl px-6 py-5 text-lg font-bold focus:border-accent focus:ring-4 focus:ring-accent/10 outline-none transition-all placeholder:text-text-secondary/30 h-20"
const LABEL_CLASS =
    "text-xs font-black text-text-secondary uppercase tracking-[0.2em] px-2 flex items-center gap-3"

function QuotationRequestForm() {
    const { lang, t } = useLanguage()
    const searchParams = useSearchParams()
    const { data: session, status } = useSession()
    const requestedService = findService(searchParams.get("service"))
    const requestedPlan = (searchParams.get("plan") || "").slice(0, 120)

    const [isLoading, setIsLoading] = useState(false)
    const [referenceId, setReferenceId] = useState<string | null>(null)
    const [error, setError] = useState("")
    const submittingRef = useRef(false)
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        phone: "",
        company: "",
        serviceSlug: requestedService?.slug ?? "",
        plan: requestedPlan,
        budget: "",
        timeline: "",
        message: "",
        website: "",
    })

    const selectedService = findService(formData.serviceSlug)

    // Logged-in customers should not retype what we already know.
    // Prefill only empty fields so typed input is never overwritten.
    useEffect(() => {
        if (status !== "authenticated" || !session?.user) return
        const user = session.user as { name?: string | null; email?: string | null }
        setFormData((prev) => ({
            ...prev,
            name: prev.name || user.name || "",
            email: prev.email || user.email || "",
        }))
        let cancelled = false
        fetch("/api/profile")
            .then((res) => (res.ok ? res.json() : null))
            .then((profile) => {
                if (cancelled || !profile) return
                setFormData((prev) => ({
                    ...prev,
                    name: prev.name || profile.name || "",
                    email: prev.email || profile.email || "",
                    phone: prev.phone || profile.phone || profile.whatsapp || "",
                }))
            })
            .catch(() => undefined)
        return () => {
            cancelled = true
        }
    }, [session, status])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (submittingRef.current) return
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
        if (!formData.name.trim() || !emailOk || !formData.message.trim()) {
            setError(t("service_order.form.error_required"))
            return
        }
        setError("")
        submittingRef.current = true
        setIsLoading(true)
        try {
            const res = await fetch("/api/quotations/request", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formData.name.trim(),
                    email: formData.email.trim(),
                    phone: formData.phone.trim() || undefined,
                    company: formData.company.trim() || undefined,
                    serviceSlug: formData.serviceSlug || undefined,
                    plan: formData.plan.trim() || undefined,
                    budget: formData.budget.trim() || undefined,
                    timeline: formData.timeline.trim() || undefined,
                    message: formData.message.trim(),
                    website: formData.website,
                }),
            })
            if (res.ok) {
                const data = await res.json().catch(() => ({}))
                setReferenceId(typeof data?.id === "string" ? data.id : "")
                toast.success(t("service_order.form.success_title"))
            } else {
                const message = await readPublicError(
                    res,
                    lang,
                    t("service_order.form.error_failed")
                )
                setError(message)
                toast.error(message)
            }
        } catch {
            setError(t("service_order.form.error_failed"))
            toast.error(t("service_order.form.error_failed"))
        } finally {
            submittingRef.current = false
            setIsLoading(false)
        }
    }

    if (referenceId !== null) {
        return (
            <main dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-screen bg-bg-primary flex items-center justify-center p-6 text-text-primary">
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="max-w-xl w-full"
                >
                    <Card className="p-12 md:p-20 text-center space-y-10 border-border-color bg-bg-secondary/30 backdrop-blur-3xl shadow-4xl relative overflow-hidden">
                        <div className="w-28 h-28 bg-emerald-500/10 border-2 border-emerald-500/20 rounded-[2.5rem] flex items-center justify-center mx-auto shadow-3xl relative">
                            <CheckCircle2 className="w-14 h-14 text-emerald-500 relative z-10" />
                        </div>
                        <div>
                            <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-text-primary mb-4">
                                {t("service_order.form.success_title")}
                            </h1>
                            <p className="text-text-secondary text-lg md:text-xl leading-relaxed font-medium opacity-80 max-w-sm mx-auto">
                                {t("service_order.form.success_body")}
                            </p>
                            {selectedService && (
                                <p className="mt-6 font-black text-accent">
                                    {t("service_order.form.selected_service")}: {t(selectedService.labelKey)}
                                    {formData.plan ? ` (${formData.plan})` : ""}
                                </p>
                            )}
                            {referenceId && (
                                <p className="mt-4 text-text-secondary font-bold" dir="ltr">
                                    {t("service_order.form.reference")}: {referenceId}
                                </p>
                            )}
                        </div>
                        <div className="pt-10 border-t border-border-color/50 flex flex-col sm:flex-row gap-4 justify-center">
                            <Link
                                href="/"
                                className="inline-flex items-center justify-center gap-4 px-10 py-5 bg-accent text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:scale-105 transition-all shadow-xl shadow-accent/20"
                            >
                                <ArrowLeft className={`w-5 h-5 ${lang === "ar" ? "rotate-180" : ""}`} />
                                {t("service_order.form.back_home")}
                            </Link>
                            <Link
                                href="/services"
                                className="inline-flex items-center justify-center gap-4 px-10 py-5 border-2 border-border-color rounded-2xl font-black text-sm uppercase tracking-widest hover:border-accent hover:text-accent transition-all"
                            >
                                {t("service_order.form.browse_services")}
                            </Link>
                        </div>
                    </Card>
                </motion.div>
                <NexBotAI />
            </main>
        )
    }

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-screen bg-bg-primary pt-40 pb-32 px-6 text-text-primary relative overflow-hidden">
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-accent/5 rounded-full blur-[160px] pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-purple-600/5 rounded-full blur-[140px] pointer-events-none" />

            <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-20 items-stretch relative z-10">
                <div className="lg:col-span-12 xl:col-span-5 flex flex-col justify-center space-y-12">
                    <motion.div
                        initial={{ opacity: 0, x: -30 }}
                        animate={{ opacity: 1, x: 0 }}
                    >
                        <span className="inline-flex items-center gap-3 px-6 py-2.5 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-black tracking-[0.3em] uppercase mb-10 shadow-xl">
                            <Zap className="w-4 h-4 fill-accent" />
                            {t("service_order.form.badge")}
                        </span>
                        <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-text-primary mt-6 leading-[0.95] mb-10">
                            {t("service_order.form.title_prefix")}{" "}
                            <span className="text-accent">{t("service_order.form.title_accent")}</span>
                        </h1>
                        <p className="text-text-secondary text-xl md:text-2xl leading-relaxed max-w-xl font-medium opacity-80">
                            {t("service_order.form.subtitle")}
                        </p>
                        {selectedService && (
                            <p className="mt-8 inline-flex items-center gap-3 px-6 py-3 rounded-full bg-accent/10 border border-accent/20 text-accent font-black">
                                <PackageCheck className="w-5 h-5" />
                                {t("service_order.form.selected_service")}: {t(selectedService.labelKey)}
                                {formData.plan ? ` (${formData.plan})` : ""}
                            </p>
                        )}
                    </motion.div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
                        {SERVICE_CATEGORIES.slice(0, 4).map((category, i) => (
                            <motion.div
                                key={category.slug}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: i * 0.1 }}
                            >
                                <Link href={category.href}>
                                    <Card className="p-6 md:p-8 bg-bg-secondary/30 border-border-color hover:border-accent/40 transition-all duration-500 group shadow-3xl backdrop-blur-sm">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 rounded-xl bg-bg-primary border border-border-color flex items-center justify-center group-hover:bg-accent group-hover:text-white transition-all">
                                                {i % 2 === 0 ? <Globe className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
                                            </div>
                                            <span className="font-black text-xs md:text-sm text-text-primary uppercase tracking-widest leading-tight">
                                                {t(category.labelKey)}
                                            </span>
                                        </div>
                                    </Card>
                                </Link>
                            </motion.div>
                        ))}
                    </div>
                </div>

                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: "circOut" }}
                    className="lg:col-span-12 xl:col-span-7"
                >
                    <Card className="p-10 md:p-14 lg:p-16 border-border-color bg-bg-secondary/40 backdrop-blur-3xl rounded-[3rem] shadow-4xl relative overflow-hidden">
                        <div className="mb-14">
                            <h2 className="text-3xl md:text-4xl font-black tracking-tighter text-text-primary uppercase">
                                {t("service_order.form.heading")}
                            </h2>
                            <p className="text-text-secondary font-medium mt-3 opacity-70">
                                {t("service_order.form.heading_hint")}
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-10" noValidate>
                            {/* Honeypot: hidden from people, filled only by bots. */}
                            <div className="hidden" aria-hidden="true">
                                <label htmlFor="quotation-website">Website</label>
                                <Input
                                    variant="bare"
                                    id="quotation-website"
                                    type="text"
                                    tabIndex={-1}
                                    autoComplete="off"
                                    value={formData.website}
                                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                                />
                            </div>

                            <div className="grid md:grid-cols-2 gap-8">
                                <div className="space-y-3">
                                    <label htmlFor="quotation-name" className={LABEL_CLASS}>
                                        <User className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.name")}
                                    </label>
                                    <Input
                                        variant="bare"
                                        id="quotation-name"
                                        type="text"
                                        required
                                        autoComplete="name"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className={FIELD_CLASS}
                                        placeholder={t("service_order.form.name_placeholder")}
                                    />
                                </div>
                                <div className="space-y-3">
                                    <label htmlFor="quotation-email" className={LABEL_CLASS}>
                                        <Mail className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.email")}
                                    </label>
                                    <Input
                                        variant="bare"
                                        id="quotation-email"
                                        type="email"
                                        required
                                        autoComplete="email"
                                        dir="ltr"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className={FIELD_CLASS}
                                        placeholder={t("service_order.form.email_placeholder")}
                                    />
                                </div>
                            </div>

                            <div className="grid md:grid-cols-2 gap-8">
                                <div className="space-y-3">
                                    <label htmlFor="quotation-phone" className={LABEL_CLASS}>
                                        <Phone className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.phone")}
                                    </label>
                                    <Input
                                        variant="bare"
                                        id="quotation-phone"
                                        type="tel"
                                        autoComplete="tel"
                                        dir="ltr"
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        className={FIELD_CLASS}
                                        placeholder={t("service_order.form.phone_placeholder")}
                                    />
                                </div>
                                <div className="space-y-3">
                                    <label htmlFor="quotation-company" className={LABEL_CLASS}>
                                        <Building2 className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.company")}
                                    </label>
                                    <Input
                                        variant="bare"
                                        id="quotation-company"
                                        type="text"
                                        autoComplete="organization"
                                        value={formData.company}
                                        onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                                        className={FIELD_CLASS}
                                        placeholder={t("service_order.form.company_placeholder")}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label htmlFor="quotation-service" className={LABEL_CLASS}>
                                    <Search className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.service")}
                                </label>
                                <NativeSelect
                                    id="quotation-service"
                                    value={formData.serviceSlug}
                                    onChange={(e) => setFormData({ ...formData, serviceSlug: e.target.value })}
                                    className={`${FIELD_CLASS} appearance-none cursor-pointer`}
                                >
                                    <option value="" className="bg-bg-secondary">
                                        {t("service_order.form.service_general")}
                                    </option>
                                    {SERVICE_CATEGORIES.map((category) => (
                                        <optgroup key={category.slug} label={t(category.labelKey)} className="bg-bg-secondary">
                                            <option value={category.slug} className="bg-bg-secondary">
                                                {t(category.labelKey)}
                                            </option>
                                            {category.details.map((item) => (
                                                <option key={item.slug} value={item.slug} className="bg-bg-secondary">
                                                    {t(item.labelKey)}
                                                </option>
                                            ))}
                                        </optgroup>
                                    ))}
                                </NativeSelect>
                            </div>

                            {formData.plan && (
                                <div className="space-y-3">
                                    <label htmlFor="quotation-plan" className={LABEL_CLASS}>
                                        <PackageCheck className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.plan")}
                                    </label>
                                    <Input
                                        variant="bare"
                                        id="quotation-plan"
                                        type="text"
                                        value={formData.plan}
                                        onChange={(e) => setFormData({ ...formData, plan: e.target.value })}
                                        className={FIELD_CLASS}
                                    />
                                </div>
                            )}

                            <div className="grid md:grid-cols-2 gap-8">
                                <div className="space-y-3">
                                    <label htmlFor="quotation-budget" className={LABEL_CLASS}>
                                        <Wallet className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.budget")}
                                    </label>
                                    <Input
                                        variant="bare"
                                        id="quotation-budget"
                                        type="text"
                                        value={formData.budget}
                                        onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                                        className={FIELD_CLASS}
                                        placeholder={t("service_order.form.budget_placeholder")}
                                    />
                                </div>
                                <div className="space-y-3">
                                    <label htmlFor="quotation-timeline" className={LABEL_CLASS}>
                                        <CalendarClock className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.timeline")}
                                    </label>
                                    <Input
                                        variant="bare"
                                        id="quotation-timeline"
                                        type="text"
                                        value={formData.timeline}
                                        onChange={(e) => setFormData({ ...formData, timeline: e.target.value })}
                                        className={FIELD_CLASS}
                                        placeholder={t("service_order.form.timeline_placeholder")}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label htmlFor="quotation-message" className={LABEL_CLASS}>
                                    <MessageSquare className="w-3.5 h-3.5 text-accent" /> {t("service_order.form.message")}
                                </label>
                                <Textarea
                                    variant="bare"
                                    id="quotation-message"
                                    required
                                    value={formData.message}
                                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                    className="w-full bg-bg-primary border-2 border-border-color rounded-3xl px-8 py-6 text-lg font-bold focus:border-accent focus:ring-4 focus:ring-accent/10 outline-none transition-all placeholder:text-text-secondary/30 min-h-[200px] resize-none"
                                    placeholder={t("service_order.form.message_placeholder")}
                                />
                            </div>

                            {error && (
                                <p role="alert" className="text-destructive font-bold text-center">
                                    {error}
                                </p>
                            )}

                            <button
                                type="submit"
                                disabled={isLoading}
                                className="nexit-primary nexit-primary-lg w-full flex disabled:opacity-50 group"
                            >
                                {isLoading ? (
                                    <Loader2 className="w-6 h-6 animate-spin" />
                                ) : (
                                    <Send className="w-6 h-6 group-hover:translate-x-2 group-hover:-translate-y-2 transition-transform duration-500" />
                                )}
                                {isLoading ? t("service_order.form.submitting") : t("service_order.form.submit")}
                            </button>

                            <p className="text-[10px] text-text-secondary text-center uppercase font-black tracking-[0.2em] opacity-50">
                                {t("service_order.form.privacy_note")}
                            </p>
                        </form>
                    </Card>
                </motion.div>
            </div>
            <NexBotAI />
        </main>
    )
}

export default function QuotationRequestPage() {
    return (
        <Suspense fallback={null}>
            <QuotationRequestForm />
        </Suspense>
    )
}
