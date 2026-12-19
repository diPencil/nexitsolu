"use client"

import { useState, useEffect } from "react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { PageHero } from "@/components/sections/page-hero"
import { PageSection } from "@/components/sections/page-section"
import { motion, AnimatePresence } from "framer-motion"
import { useSession } from "next-auth/react"
import Link from "next/link"
import {
    Building2, Clock, Calendar, ShieldCheck,
    Briefcase, MessageSquare, CheckCircle2,
    Monitor, Cpu, Globe, Zap, Users, UserCheck, ArrowLeft,
    Lock, ShieldAlert, ArrowUpRight, ChevronRight, ChevronLeft
} from "lucide-react"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { Card } from "@/components/ui/data-display/card"
import { readPublicError } from "@/lib/shared/public-form-error"
import { Input } from "@/components/ui/forms/input"
import { toast } from "sonner"

export default function ManagedITClient() {
    const { lang, t } = useLanguage()
    const { data: session, status } = useSession()
    const [step, setStep] = useState(1)
    const [formData, setFormData] = useState({
        companyName: "",
        industry: "",
        services: [] as string[],
        model: "remote", // remote, part-time, full-time
        days: "5",
        hours: "8",
        contactName: "",
        email: "",
        phone: ""
    })
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isSuccess, setIsSuccess] = useState(false)
    const [requestId, setRequestId] = useState<string | null>(null)
    const isCorporate = (session?.user as any)?.role === 'COMPANY' || (session?.user as any)?.role === 'ADMIN'

    useEffect(() => {
        if (status === 'authenticated' && session?.user) {
            const user = session.user as any;
            setFormData(prev => ({
                ...prev,
                companyName: prev.companyName || user.username || user.name || "",
                contactName: prev.contactName || user.name || "",
                email: prev.email || user.email || "",
                phone: prev.phone || user.phone || ""
            }))
        }
    }, [session, status])

    const serviceOptions = [
        { id: "infra", label: t("services_pages.managed_it.form.services.infra"), icon: Cpu },
        { id: "cyber", label: t("services_pages.managed_it.form.services.cyber"), icon: ShieldCheck },
        { id: "helpdesk", label: t("services_pages.managed_it.form.services.helpdesk"), icon: Users },
        { id: "cloud", label: t("services_pages.managed_it.form.services.cloud"), icon: Globe },
        { id: "network", label: t("services_pages.managed_it.form.services.network"), icon: Zap },
        { id: "devops", label: t("services_pages.managed_it.form.services.maintenance"), icon: Monitor },
    ]

    const nextStep = () => setStep(s => s + 1)
    const prevStep = () => setStep(s => s - 1)

    const toggleService = (id: string) => {
        setFormData(prev => ({
            ...prev,
            services: prev.services.includes(id)
                ? prev.services.filter(s => s !== id)
                : [...prev.services, id]
        }))
    }

    const handleSubmit = async () => {
        if (status === 'unauthenticated' && (!formData.contactName.trim() || !formData.email.trim() || !formData.phone.trim())) {
            toast.error(lang === 'ar'
                ? "يرجى إدخال اسم التواصل والبريد الإلكتروني ورقم الهاتف حتى نتمكن من الوصول إليك"
                : "Please add a contact name, email, and phone so we can reach you")
            return
        }
        setIsSubmitting(true)
        try {
            const res = await fetch("/api/managed-it", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            })
            if (res.ok) {
                const data = await res.json()
                setRequestId(data.id)
                // Guests are not auto-logged-in: the account created for a
                // guest request has a random unknown password (risk R-10).
                // The team contacts the guest using the submitted details.
                setIsSuccess(true)
            } else {
                toast.error(
                    await readPublicError(
                        res,
                        lang,
                        t("services_pages.managed_it.error_login")
                    )
                )
            }
        } catch (error) {
            console.error("Submission error:", error)
            toast.error(t("common.load_failed"))
        } finally {
            setIsSubmitting(false)
        }
    }

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="bg-bg-primary min-h-screen text-text-primary">
            {/* Header / Breadcrumb Area */}
            <div className="max-w-7xl mx-auto pt-24 md:pt-32 px-4 md:px-6 relative z-20 flex flex-wrap items-center justify-between gap-4">
                <Link href="/" className="inline-flex items-center text-text-secondary hover:text-accent transition-all text-sm font-medium group">
                    <div className="w-8 h-8 rounded-full border border-border-color flex items-center justify-center me-3 group-hover:bg-accent group-hover:text-white transition-all group-hover:border-accent">
                        {lang === 'ar' ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </div>
                    {t("services_pages.managed_it.back_to_home")}
                </Link>
                <div className="flex flex-wrap gap-3">
                    <Link href="/services" className="inline-flex items-center px-4 py-2.5 rounded-full border border-border text-sm font-medium hover:border-accent hover:text-accent transition-all">
                        {t("service_order.all_services")}
                    </Link>
                    <Link href="/quotation/request?service=managed-it" className="inline-flex items-center nexit-primary">
                        {t("service_order.request_cta")}
                    </Link>
                </div>
            </div>

            {/* Premium Enterprise Hero */}
            <PageSection className="pt-6! pb-6! px-4! md:px-6!">
                <div className="relative w-full max-w-7xl mx-auto rounded-4xl md:rounded-[3rem] bg-card border border-border hover:border-primary/50 transition-colors duration-700 p-5 sm:p-8 lg:px-16 lg:py-9 overflow-hidden group">
                    <motion.div
                        animate={{ x: [0, 100, 0], y: [0, 30, 0], scale: [1, 1.2, 1] }}
                        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
                        className="absolute -top-24 -start-24 size-96 bg-primary/20 rounded-full blur-[100px] pointer-events-none group-hover:bg-[#0066FF]/30 transition-colors duration-700"
                    />
                    <motion.div
                        animate={{ x: [0, -100, 0], y: [0, -30, 0], scale: [1, 1.5, 1] }}
                        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
                        className="absolute -bottom-24 -end-24 size-96 bg-primary/15 rounded-full blur-[100px] pointer-events-none group-hover:bg-[#0066FF]/25 transition-colors duration-700"
                    />
                    <div className="flex flex-col md:flex-row justify-between items-center gap-6 md:gap-8 relative z-10">
                        <div className="min-w-0 max-w-3xl">
                            <span className="inline-block px-4 py-1.5 rounded-full bg-[#0066FF]/10 text-[#0066FF] text-xs font-bold ltr:tracking-widest uppercase mb-4">
                                {t("service_order.categories.managed_it")}
                            </span>
                            
                            <motion.h1 
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className="text-3xl min-[360px]:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-medium text-foreground mb-4 ltr:tracking-tight rtl:leading-tight"
                            >
                                {t("services_pages.managed_it.hero_title")}{t("services_pages.managed_it.hero_title_accent")}<br/>
                                {t("services_pages.managed_it.hero_title_suffix")}
                            </motion.h1>
                            
                            <motion.p 
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className="text-muted-foreground text-base sm:text-lg lg:text-xl leading-relaxed mb-6 max-w-2xl"
                            >
                                {t("services_pages.managed_it.hero_subtitle")}
                            </motion.p>
                            
                            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
                                {["plans", "dashboard", "iso"].map(key => (
                                    <span key={key} className="flex items-center gap-2">
                                        <span className="size-1.5 rounded-full bg-green-500" />
                                        {t(`services_pages.managed_it.badges.${key}`)}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Auth Visual Block */}
                        <div className="flex justify-center md:justify-end w-full md:w-auto md:shrink-0">
                            <AnimatePresence mode="wait">
                                {status === 'authenticated' ? (
                                    <motion.div 
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="flex flex-col items-center gap-3 bg-secondary border border-border rounded-2xl p-5 backdrop-blur-sm min-w-[180px] max-w-full md:max-w-60 text-center"
                                    >
                                        <div className="size-14 rounded-full bg-linear-to-br from-[#0066FF] to-purple-600 flex items-center justify-center font-bold text-xl text-white">
                                            {session?.user?.name?.[0]?.toUpperCase() || 'U'}
                                        </div>
                                        <div className="max-w-full wrap-anywhere">
                                            <p className="text-sm font-bold text-foreground">{session?.user?.name}</p>
                                            <p className="text-[10px] text-muted-foreground">{session?.user?.email}</p>
                                        </div>
                                        <Link
                                            href={(session?.user as any)?.role === 'ADMIN' ? '/admin' : '/profile'}
                                            className="nexit-primary nexit-primary-sm w-full"
                                        >
                                            {(session?.user as any)?.role === 'ADMIN'
                                                ? t("services_pages.managed_it.auth.admin_panel")
                                                : t("services_pages.managed_it.auth.my_dashboard")
                                            }
                                        </Link>
                                    </motion.div>
                                ) : (
                                    <motion.div 
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        className="flex flex-col items-center gap-3 md:items-end"
                                    >
                                        <p className="text-xs font-semibold text-muted-foreground">
                                            {t("services_pages.managed_it.auth.secure_access")} · {t("services_pages.managed_it.auth.private_access")}
                                        </p>
                                        <div className="flex flex-wrap justify-center gap-2">
                                            <Link href="/login" className="px-4 py-2.5 rounded-full bg-secondary border border-border text-foreground hover:border-primary/50 text-sm font-medium">
                                                {t("services_pages.managed_it.auth.company_login")}
                                            </Link>
                                            <Link href="/register/corporate" className="px-4 py-2.5 rounded-full bg-primary text-primary-foreground hover:bg-blue-600 text-sm font-medium">
                                                {t("services_pages.managed_it.auth.register_now")}
                                            </Link>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                    <ShieldCheck aria-hidden className="absolute -bottom-[20%] -end-[5%] w-[40%] h-[40%] text-foreground/15 rotate-12 hidden lg:block pointer-events-none" />
                </div>
            </PageSection>

            {/* Main Form Section */}
            <PageSection className="pt-4! pb-16! max-w-6xl mx-auto px-4! sm:px-6! scroll-mt-24" id="request-form">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
                    
                    {/* Feature Cards Column */}
                    <div className="lg:col-span-4 flex flex-col gap-4">
                        <Card className="gap-4 p-5 sm:p-6 border-border-color bg-bg-secondary/30 backdrop-blur-2xl relative overflow-hidden group">
                            <div className="absolute top-0 left-0 w-full h-1 bg-accent/20 group-hover:bg-accent transition-all duration-700" />
                            <h3 className="text-lg font-semibold text-text-primary leading-tight">
                                {t("services_pages.managed_it.advantage_title")}
                            </h3>
                            <div className="space-y-5">
                                {[
                                    { title: t("services_pages.managed_it.advantages.cost.title"), desc: t("services_pages.managed_it.advantages.cost.desc"), icon: Zap },
                                    { title: t("services_pages.managed_it.advantages.response.title"), desc: t("services_pages.managed_it.advantages.response.desc"), icon: Clock },
                                    { title: t("services_pages.managed_it.advantages.certified.title"), desc: t("services_pages.managed_it.advantages.certified.desc"), icon: ShieldCheck }
                                ].map((item, i) => (
                                    <div key={i} className="flex gap-3 group/item">
                                        <div className="size-9 shrink-0 rounded-xl bg-bg-primary border border-border-color flex items-center justify-center text-accent group-hover/item:bg-accent group-hover/item:text-white transition-all duration-500 shadow-lg">
                                            <item.icon className="w-5 h-5" />
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="font-semibold text-sm text-text-primary mb-1 group-hover/item:text-accent transition-colors">{item.title}</h4>
                                            <p className="text-text-secondary text-sm leading-snug">{item.desc}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>

                        {/* Visual Power Badge */}
                        <Card className="p-4 sm:p-5 border-border-color bg-accent relative overflow-hidden group shadow-4xl">
                             <div className="absolute inset-0 bg-[radial-gradient(circle_at_100%_0%,rgba(255,255,255,0.2),transparent_60%)] pointer-events-none" />
                             <ShieldCheck className="absolute -bottom-10 -right-10 w-48 h-48 text-white/5 rotate-12 group-hover:scale-110 transition-transform duration-1000" />
                             <div className="flex items-center gap-3 relative z-10">
                                <div className="size-11 shrink-0 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
                                    <ShieldCheck className="size-6 text-white" aria-hidden="true" />
                                </div>
                                <div className="text-white">
                                    <p className="text-xs font-semibold">{t("services_pages.managed_it.iso_badge")}</p>
                                    <h4 className="text-lg font-bold">ISO 27001</h4>
                                </div>
                             </div>
                        </Card>
                    </div>

                    {/* Interactive Form Block */}
                    <div className="order-first lg:order-none lg:col-span-8 min-w-0">
                         {(status === 'unauthenticated' || isCorporate) ? (
                            <Card className="bg-bg-secondary/30 border-border-color rounded-2xl sm:rounded-3xl overflow-hidden shadow-lg p-0 gap-0 relative group">
                                <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 rounded-full blur-[100px] pointer-events-none" />

                                {!isSuccess && (
                                    <div className="px-4 py-4 sm:px-6 flex items-center gap-3 justify-between border-b border-border-color bg-bg-secondary/50 backdrop-blur-xl relative z-10">
                                        <div className="min-w-0">
                                            <motion.span
                                                key={`step-label-${step}`}
                                                initial={{ opacity: 0, x: -10 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                className="text-xs font-semibold text-accent mb-1 block"
                                            >
                                                {t("services_pages.managed_it.form.phase", { step })}
                                            </motion.span>
                                            <h2 className="text-lg sm:text-xl font-bold text-text-primary">
                                                {step === 1 && t("services_pages.managed_it.form.phases.1")}
                                                {step === 2 && t("services_pages.managed_it.form.phases.2")}
                                                {step === 3 && t("services_pages.managed_it.form.phases.3")}
                                                {step === 4 && t("services_pages.managed_it.form.phases.4")}
                                            </h2>
                                        </div>
                                        <div className="flex shrink-0 gap-1.5">
                                            {[1, 2, 3, 4].map(s => (
                                                <div
                                                    key={s}
                                                    className={`h-1.5 w-4 sm:w-6 rounded-full transition-colors duration-300 ${s <= step ? "bg-accent" : "bg-border-color"}`}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="p-4 sm:p-6 flex flex-col relative z-10">
                                    <AnimatePresence mode="wait">
                                        {isSuccess ? (
                                            <motion.div
                                                key="success-form"
                                                initial={{ opacity: 0, scale: 0.95 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                className="text-center py-6 flex flex-col items-center justify-center h-full"
                                            >
                                                <div className="size-16 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mb-5 shadow-lg border border-emerald-500/20 relative">
                                                    <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-2xl animate-pulse" />
                                                    <CheckCircle2 className="size-8 relative z-10" />
                                                </div>
                                                <h3 className="text-xl font-bold mb-2">{t("services_pages.managed_it.form.success.title")}</h3>
                                                <p className="text-text-secondary text-base mb-5 max-w-xl mx-auto font-medium opacity-80 leading-relaxed">
                                                    {t("services_pages.managed_it.form.success.desc")}
                                                </p>
                                                <div className="flex flex-col sm:flex-row gap-6 w-full sm:w-auto">
                                                    <Link href="/" className="nexit-primary nexit-primary-lg">
                                                        {t("services_pages.managed_it.form.success.return_home")}
                                                    </Link>
                                                    <button onClick={() => { setIsSuccess(false); setStep(1); }} className="px-4 py-2 rounded-2xl bg-bg-primary border border-border-color text-text-primary font-black text-sm uppercase tracking-widest hover:border-accent/40 transition-all">
                                                        {t("services_pages.managed_it.form.success.new_quote")}
                                                    </button>
                                                </div>
                                            </motion.div>
                                        ) : (
                                            <motion.div
                                                key={`form-inner-step-${step}`}
                                                initial={{ opacity: 0, x: lang === 'ar' ? -30 : 30 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: lang === 'ar' ? 30 : -30 }}
                                                transition={{ duration: 0.5, ease: "circOut" }}
                                                className="h-full flex flex-col"
                                            >
                                                {step === 1 && (
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                        {serviceOptions.map(opt => (
                                                            <button
                                                                key={opt.id}
                                                                onClick={() => toggleService(opt.id)}
                                                                className={`min-h-16 sm:min-h-20 p-3 pe-8 rounded-xl border transition-colors text-start flex items-center gap-3 group/opt relative overflow-hidden ${formData.services.includes(opt.id)
                                                                    ? "bg-accent/10 border-accent"
                                                                    : "bg-bg-primary border-border-color hover:border-accent/40"
                                                                    }`}
                                                            >
                                                                {formData.services.includes(opt.id) && (
                                                                    <div className="absolute top-2 end-2 size-4 rounded-full bg-accent flex items-center justify-center">
                                                                        <CheckCircle2 className="w-4 h-4 text-white" />
                                                                    </div>
                                                                )}
                                                                <div className={`size-9 sm:size-10 shrink-0 rounded-xl flex items-center justify-center transition-all duration-500 border ${formData.services.includes(opt.id)
                                                                    ? "bg-accent text-white border-accent"
                                                                    : "bg-bg-secondary text-text-secondary border-border-color group-hover/opt:bg-accent group-hover/opt:text-white"
                                                                    }`}>
                                                                    <opt.icon className="size-5" />
                                                                </div>
                                                                <span className={`font-semibold text-sm leading-snug transition-colors ${formData.services.includes(opt.id) ? "text-text-primary" : "text-text-primary group-hover/opt:text-accent"}`}>
                                                                    {opt.label}
                                                                </span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}

                                                {step === 2 && (
                                                    <div className="space-y-3">
                                                        {[
                                                            { id: "remote", title: t("services_pages.managed_it.form.models.remote.title"), desc: t("services_pages.managed_it.form.models.remote.desc"), icon: Globe },
                                                            { id: "part-time", title: t("services_pages.managed_it.form.models.part_time.title"), desc: t("services_pages.managed_it.form.models.part_time.desc"), icon: Clock },
                                                            { id: "full-time", title: t("services_pages.managed_it.form.models.full_time.title"), desc: t("services_pages.managed_it.form.models.full_time.desc"), icon: UserCheck },
                                                        ].map(opt => (
                                                            <button
                                                                key={opt.id}
                                                                onClick={() => setFormData({ ...formData, model: opt.id })}
                                                                className={`w-full p-3 sm:p-4 rounded-xl border transition-colors text-start flex items-center gap-3 group/model overflow-hidden relative ${formData.model === opt.id
                                                                    ? "bg-accent border-accent"
                                                                    : "bg-bg-primary border-border-color hover:border-accent/40"
                                                                    }`}
                                                            >
                                                                <div className={`size-10 shrink-0 rounded-xl flex items-center justify-center transition-all duration-500 border-2 ${formData.model === opt.id
                                                                    ? "bg-white dark:bg-primary text-accent dark:text-primary-foreground border-white dark:border-primary shadow-2xl"
                                                                    : "bg-bg-secondary text-text-secondary border-border-color group-hover/model:border-accent/40 group-hover/model:text-accent"
                                                                    }`}>
                                                                    <opt.icon className="size-5" />
                                                                </div>
                                                                <div className="flex-1">
                                                                    <h4 className={`font-semibold text-base mb-0.5 ${formData.model === opt.id ? "text-white" : "text-text-primary"}`}>{opt.title}</h4>
                                                                    <p className={`text-sm leading-snug ${formData.model === opt.id ? "text-white/80" : "text-text-secondary"}`}>{opt.desc}</p>
                                                                </div>
                                                                {formData.model === opt.id && (
                                                                    <div className="text-white">
                                                                        {lang === 'ar' ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
                                                                    </div>
                                                                )}
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}

                                                {step === 3 && (
                                                    <div className="space-y-5">
                                                        <div className="space-y-3">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-1 h-5 bg-accent rounded-full" />
                                                                <label className="text-sm font-semibold text-text-primary flex items-center gap-3">
                                                                    <Calendar className="w-5 h-5 text-accent" />
                                                                    {formData.model === "full-time"
                                                                        ? t("services_pages.managed_it.form.scheduling.monthly")
                                                                        : t("services_pages.managed_it.form.scheduling.weekly")
                                                                    }
                                                                </label>
                                                            </div>
                                                            <div className="flex flex-wrap gap-2">
                                                                {(formData.model === "full-time" ? ["20", "24", "26"] : ["1", "2", "3", "4", "5", "6", "7"]).map(d => (
                                                                    <button
                                                                        key={d}
                                                                        onClick={() => setFormData({ ...formData, days: d })}
                                                                        className={`min-w-11 h-11 px-3 rounded-xl border flex items-center justify-center font-semibold text-sm transition-all duration-500 ${formData.days === d
                                                                            ? "bg-accent border-accent text-white shadow-sm"
                                                                            : "bg-bg-primary border-border-color text-text-secondary hover:border-accent/40"
                                                                            }`}
                                                                    >
                                                                        {d}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>

                                                        <div className="space-y-3">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-1 h-5 bg-accent rounded-full" />
                                                                <label className="text-sm font-semibold text-text-primary flex items-center gap-3">
                                                                    <Clock className="w-5 h-5 text-accent" />
                                                                    {formData.model === "full-time"
                                                                        ? t("services_pages.managed_it.form.scheduling.daily_ops")
                                                                        : t("services_pages.managed_it.form.scheduling.support_hours")
                                                                    }
                                                                </label>
                                                            </div>
                                                            <div className="flex flex-wrap gap-2 items-center">
                                                                {formData.model === "remote" && (
                                                                    <button
                                                                        onClick={() => setFormData({ ...formData, hours: "24/7" })}
                                                                        className={`px-3 min-w-11 h-11 rounded-xl border flex items-center justify-center font-semibold text-sm transition-all duration-500 ${formData.hours === "24/7"
                                                                            ? "bg-accent border-accent text-white shadow-sm"
                                                                            : "bg-bg-primary border-border-color text-text-secondary hover:border-accent/40"
                                                                            }`}
                                                                    >
                                                                        24/7 {t("services_pages.managed_it.form.scheduling.full_response")}
                                                                    </button>
                                                                )}
                                                                {(formData.model === "part-time" ? ["2", "4", "6", "8"] : (formData.model === "full-time" ? ["8", "9", "10", "12"] : ["4", "8", "12"])).map(h => (
                                                                    <button
                                                                        key={h}
                                                                        onClick={() => setFormData({ ...formData, hours: h })}
                                                                        className={`px-3 min-w-11 h-11 rounded-xl border flex items-center justify-center font-semibold text-sm transition-all duration-500 ${formData.hours === h
                                                                            ? "bg-accent border-accent text-white shadow-sm"
                                                                            : "bg-bg-primary border-border-color text-text-secondary hover:border-accent/40"
                                                                            }`}
                                                                    >
                                                                        {h} {t("common.hours")}
                                                                    </button>
                                                                ))}
                                                                <div className="relative group/input w-full sm:w-56">
                                                                    <Input variant="bare"
                                                                        type="text"
                                                                        placeholder={t("services_pages.managed_it.form.scheduling.custom_placeholder")}
                                                                        className={`h-11 px-3 rounded-xl border bg-bg-primary outline-none placeholder:text-text-secondary text-base sm:text-sm w-full ${!["2", "4", "6", "8", "9", "10", "12", "24/7"].includes(formData.hours) && formData.hours !== ""
                                                                            ? "border-accent text-text-primary"
                                                                            : "border-border-color text-text-secondary focus:border-accent/60"
                                                                            }`}
                                                                        onChange={(e) => setFormData({ ...formData, hours: e.target.value })}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                {step === 4 && (
                                                    <div className="space-y-4">
                                                        <div className="grid sm:grid-cols-2 gap-4">
                                                            <div className="space-y-1.5">
                                                                <label className="block text-xs font-semibold text-text-primary">{t("services_pages.managed_it.form.company_data.name")}</label>
                                                                <div className="relative group/form">
                                                                    <Building2 className="absolute start-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary mt-0.5 group-focus-within/form:text-accent transition-colors" />
                                                                    <Input variant="bare"
                                                                        type="text"
                                                                        placeholder={t("services_pages.managed_it.form.company_data.placeholder_name")}
                                                                        className={`w-full border-2 rounded-xl py-2 ps-10 pe-3 outline-none transition-all h-11 text-base sm:text-sm font-medium ${status === 'authenticated' ? 'bg-bg-secondary/50 border-border-color text-text-secondary cursor-not-allowed' : 'bg-bg-primary border-border-color focus:border-accent'}`}
                                                                        value={formData.companyName}
                                                                        onChange={(e) => status !== 'authenticated' && setFormData({ ...formData, companyName: e.target.value })}
                                                                        readOnly={status === 'authenticated'}
                                                                    />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-1.5">
                                                                <label className="block text-xs font-semibold text-text-primary">{t("services_pages.managed_it.form.company_data.industry")} <span className="text-accent">*</span></label>
                                                                <div className="relative group/form">
                                                                    <Briefcase className="absolute start-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary mt-0.5 group-focus-within/form:text-accent transition-colors" />
                                                                    <Input variant="bare"
                                                                        type="text"
                                                                        placeholder={t("services_pages.managed_it.form.company_data.placeholder_industry")}
                                                                        className="w-full bg-bg-primary border-2 border-border-color rounded-xl py-2 ps-10 pe-3 focus:border-accent outline-none transition-all h-11 text-base sm:text-sm font-medium"
                                                                        value={formData.industry}
                                                                        onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                                                                        required
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                        
                                                        <div className="space-y-4 pt-4 border-t border-border-color/50">
                                                            <div className="space-y-1.5">
                                                                <label className="block text-xs font-semibold text-text-primary">{t("services_pages.managed_it.form.company_data.contact_name")} <span className="text-accent">*</span></label>
                                                                <div className="relative group/form">
                                                                    <UserCheck className="absolute start-3 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary mt-0.5 group-focus-within/form:text-accent transition-colors" />
                                                                    <Input variant="bare"
                                                                        type="text"
                                                                        placeholder={t("services_pages.managed_it.form.company_data.placeholder_contact")}
                                                                        className="w-full bg-bg-primary border-2 border-border-color rounded-xl py-2 ps-10 pe-3 focus:border-accent outline-none transition-all h-11 text-base sm:text-sm font-medium"
                                                                        value={formData.contactName}
                                                                        onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                                                                        required
                                                                    />
                                                                </div>
                                                            </div>
                                                            <div className="grid sm:grid-cols-2 gap-4">
                                                                <div className="space-y-1.5">
                                                                    <label className="block text-xs font-semibold text-text-primary">{t("services_pages.managed_it.form.company_data.email")}</label>
                                                                    <Input variant="bare"
                                                                        type="email"
                                                                        className={`w-full border-2 rounded-xl py-2 px-3 outline-none transition-all h-11 text-base sm:text-sm font-medium ${status === 'authenticated' ? 'bg-bg-secondary/50 border-border-color text-text-secondary cursor-not-allowed' : 'bg-bg-primary border-border-color focus:border-accent'}`}
                                                                        value={formData.email}
                                                                        onChange={(e) => status !== 'authenticated' && setFormData({ ...formData, email: e.target.value })}
                                                                        readOnly={status === 'authenticated'}
                                                                    />
                                                                </div>
                                                                <div className="space-y-1.5">
                                                                    <label className="block text-xs font-semibold text-text-primary">{t("services_pages.managed_it.form.company_data.phone")}</label>
                                                                    <Input variant="bare"
                                                                        type="tel"
                                                                        className={`w-full border-2 rounded-xl py-2 px-3 outline-none transition-all h-11 text-base sm:text-sm font-medium ${status === 'authenticated' ? 'bg-bg-secondary/50 border-border-color text-text-secondary cursor-not-allowed' : 'bg-bg-primary border-border-color focus:border-accent'}`}
                                                                        value={formData.phone}
                                                                        onChange={(e) => status !== 'authenticated' && setFormData({ ...formData, phone: e.target.value })}
                                                                        readOnly={status === 'authenticated'}
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>

                                {/* Persistent Multi-step Footer */}
                                {!isSuccess && (
                                    <div className="bg-bg-secondary/50 p-4 sm:px-6 border-t border-border-color backdrop-blur-3xl flex flex-wrap justify-between gap-2 mt-auto relative z-20">
                                        {step > 1 ? (
                                            <button
                                                onClick={prevStep}
                                                className="min-w-11 justify-center px-3 min-h-11 rounded-full border border-border-color text-text-secondary font-semibold text-sm hover:border-accent/40 hover:text-text-primary transition-all flex items-center gap-3 group/back"
                                            >
                                                {lang === 'ar' ? <ChevronRight className="w-4 h-4 group-hover/back:translate-x-1" /> : <ChevronLeft className="w-4 h-4 group-hover/back:-translate-x-1" />}
                                                <span className="max-sm:sr-only">{t("services_pages.managed_it.form.footer.back")}</span>
                                            </button>
                                        ) : <div />}

                                        {step < 4 ? (
                                            <button
                                                onClick={nextStep}
                                                disabled={step === 1 && formData.services.length === 0}
                                                className="nexit-primary flex group/next disabled:opacity-40 disabled:cursor-not-allowed"
                                            >
                                                {t("services_pages.managed_it.form.footer.next")}
                                            </button>
                                        ) : (
                                            <button
                                                onClick={handleSubmit}
                                                disabled={isSubmitting || !formData.industry || !formData.contactName || (status === 'unauthenticated' && (!formData.email.trim() || !formData.phone.trim()))}
                                                className="nexit-primary flex group/submit disabled:opacity-50"
                                            >
                                                {isSubmitting ? t("services_pages.managed_it.form.footer.submitting") : t("services_pages.managed_it.form.footer.confirm")}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </Card>
                         ) : (
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.98 }}
                                animate={{ opacity: 1, scale: 1 }}
                                className="bg-bg-secondary/30 border-2 border-border-color rounded-3xl p-5 sm:p-8 text-center relative overflow-hidden h-full flex flex-col items-center justify-center shadow-lg backdrop-blur-3xl"
                            >
                                <div className="absolute top-0 right-0 w-80 h-80 bg-accent/5 rounded-full blur-[140px] pointer-events-none" />
                                <div className="absolute bottom-0 left-0 w-80 h-80 bg-purple-600/5 rounded-full blur-[140px] pointer-events-none" />
                                
                                <div className="size-16 rounded-[2.5rem] bg-accent/10 text-accent flex items-center justify-center mb-5 relative border border-accent/20">
                                    <div className="absolute inset-0 bg-accent/20 rounded-[2.5rem] blur-2xl animate-pulse" />
                                    <Lock className="size-7 relative z-10" />
                                </div>
                                
                                <h2 className="text-xl sm:text-2xl font-bold mb-4 leading-tight tracking-tighter uppercase">
                                    {t("services_pages.managed_it.locked.title")}
                                </h2>
                                
                                <p className="text-text-secondary text-base mb-5 max-w-2xl mx-auto leading-relaxed font-medium opacity-80">
                                    {t("services_pages.managed_it.locked.desc")}
                                </p>
                                
                                <div className="w-full max-w-xl">
                                    <div className="p-4 rounded-2xl bg-red-500/5 border-2 border-red-500/20 flex flex-col md:flex-row items-center gap-8 relative overflow-hidden group">
                                        <div className="absolute inset-0 bg-red-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                        <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center shrink-0">
                                            <ShieldAlert className="size-5 text-red-500" />
                                        </div>
                                        <p className="text-sm text-red-500 font-bold text-center md:text-start leading-tight relative z-10">
                                            {t("services_pages.managed_it.locked.warning")}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-6 pt-5 border-t border-border-color w-full max-w-2xl text-center">
                                    <p className="text-text-secondary text-[10px] font-black uppercase tracking-[0.4em] mb-6 opacity-40">
                                        {t("services_pages.managed_it.locked.help")}
                                    </p>
                                    <div className="flex flex-wrap items-center justify-center gap-4">
                                        <Link href="/register/corporate" className="nexit-primary nexit-primary-sm">
                                            {t("common.register_company")}
                                        </Link>
                                        <Link href="/contact" className="inline-flex items-center gap-3 text-accent hover:underline text-sm font-black tracking-tight group">
                                            {t("services_pages.managed_it.locked.consult")}
                                            <ArrowUpRight className="w-5 h-5 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                                        </Link>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </div>
                </div>
            </PageSection>

            <NexBotAI />
        </main>
    )
}
