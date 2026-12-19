"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { motion } from "framer-motion"
import { User, Mail, Lock, Building2, Briefcase, Phone, MapPin, Loader2 } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { LanguageToggle } from "@/components/layout/language-toggle"
import { toast } from "sonner"
import { readPublicError } from "@/lib/shared/public-form-error"
import { Input } from "@/components/ui/forms/input"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { Checkbox } from "@/components/ui/forms/checkbox"
import { GOVERNORATES, governorateLabel } from "@/lib/shared/governorates"
import { WhatsAppIcon } from "@/components/layout/whatsapp-icon"


export default function CorporateRegisterPage() {
    const { lang, t } = useLanguage()
    const [agreed, setAgreed] = useState(false)
    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [formData, setFormData] = useState({
        username: "",     // Used for Company Name
        name: "",         // Used for Account Owner Name
        position: "",     // Used for Position (Owner, Manager, etc.)
        email: "",        // Company Email
        phone: "",        // Company Phone
        whatsapp: "",     // Company WhatsApp
        governorate: "",  // Governorate
        password: ""      // Password
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!agreed) {
            toast.error(t("common.consent_required"))
            return
        }
        setIsLoading(true)

        try {
            const res = await fetch("/api/corporate/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            })

            if (res.ok) {
                // Item 4: the account is pending admin activation,
                // so show that clearly instead of sending the user
                // to a login that will not work yet.
                toast.success(t("auth.corporatePendingTitle"))
                setSubmitted(true)
            } else {
                toast.error(
                    await readPublicError(
                        res,
                        lang,
                        lang === 'ar' ? "فشل إنشاء الحساب." : "Failed to create account."
                    )
                )
            }
        } catch (err) {
            toast.error(lang === 'ar' ? "حدث خطأ ما." : "Something went wrong.")
        } finally {
            setIsLoading(false)
        }
    }


    if (submitted) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center p-6 lg:p-12 relative overflow-hidden" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="w-full max-w-2xl relative z-10"
                >
                    <div className="bg-card border border-border rounded-[2.5rem] p-8 md:p-12 backdrop-blur-xl text-center">
                        <div className="flex justify-end mb-4">
                            <LanguageToggle />
                        </div>
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-500 mb-6">
                            <Building2 className="w-8 h-8" />
                        </div>
                        <h1 className="text-3xl font-bold text-foreground mb-4">
                            {t("auth.corporatePendingTitle")}
                        </h1>
                        <p className="text-muted-foreground text-sm leading-relaxed mb-8">
                            {t("auth.corporatePendingBody")}
                        </p>
                        <Link
                            href="/login"
                            className="inline-flex items-center justify-center rounded-2xl bg-[#0066FF] hover:bg-blue-600 text-white font-bold px-8 h-12 transition-all"
                        >
                            {t("auth.corporatePendingLogin")}
                        </Link>
                    </div>
                </motion.div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6 lg:p-12 relative overflow-hidden" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute bottom-[-10%] left-[-5%] w-[40%] h-[40%] bg-[#0066FF]/10 rounded-full blur-[100px]" />
                <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-indigo-900/10 rounded-full blur-[100px]" />
            </div>

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-2xl relative z-10"
            >
                <div className="bg-card border border-border rounded-[2.5rem] p-8 md:p-12 backdrop-blur-xl">
                    <div className="flex justify-end mb-4">
                        <LanguageToggle />
                    </div>
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#0066FF]/10 text-[#0066FF] mb-6">
                            <Building2 className="w-8 h-8" />
                        </div>
                        <h1 className="text-3xl font-bold text-foreground mb-2">
                            {lang === 'ar' ? 'تسجيل الشركات' : 'Corporate Registration'}
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            {lang === 'ar' ? 'انضم لشركائنا واحصل على خدمات ودعم تقني مخصص لشركتك' : 'Join our partners and get customized enterprise tech support'}
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-4">
                        {/* Company Name (Mapped to Username) */}
                        <div className="relative md:col-span-2">
                            <Building2 className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                            <Input variant="bare"
                                autoComplete="organization"
                                type="text"
                                required
                                placeholder={lang === 'ar' ? 'اسم الشركة' : 'Company Name'}
                                aria-label={lang === 'ar' ? 'اسم الشركة' : 'Company Name'}
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                value={formData.username}
                                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                            />
                        </div>

                        {/* Account Owner Name */}
                        <div className="relative w-full">
                            <User className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                            <Input variant="bare"
                                autoComplete="name"
                                type="text"
                                required
                                placeholder={lang === 'ar' ? 'اسم صاحب الحساب' : 'Account Owner Name'}
                                aria-label={lang === 'ar' ? 'اسم صاحب الحساب' : 'Account Owner Name'}
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        {/* Position */}
                        <div className="relative w-full">
                            <Briefcase className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                            <NativeSelect
                                required
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all appearance-none cursor-pointer`}
                                value={formData.position}
                                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                            >
                                <option value="" disabled className="text-muted-foreground">
                                    {lang === 'ar' ? 'المنصب في الشركة' : 'Your Position'}
                                </option>
                                <option value="Owner">{lang === 'ar' ? 'صاحب الشركة' : 'Company Owner'}</option>
                                <option value="Department Manager">{lang === 'ar' ? 'مدير قسم' : 'Department Manager'}</option>
                                <option value="Contract Manager">{lang === 'ar' ? 'مسؤول تعاقدات' : 'Contract Manager'}</option>
                                <option value="Other">{lang === 'ar' ? 'أخرى' : 'Other'}</option>
                            </NativeSelect>
                        </div>

                        {/* Company Email */}
                        <div className="relative">
                            <Mail className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                            <Input variant="bare"
                                autoComplete="email"
                                type="email"
                                required
                                placeholder={lang === 'ar' ? 'إيميل الشركة' : 'Company Email'}
                                aria-label={lang === 'ar' ? 'إيميل الشركة' : 'Company Email'}
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            />
                        </div>

                        {/* Company Phone */}
                        <div className="relative">
                            <Phone className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                            <Input variant="bare"
                                autoComplete="tel"
                                type="tel"
                                required
                                placeholder={lang === 'ar' ? 'رقم الخاص بالشركة' : 'Company Phone'}
                                aria-label={lang === 'ar' ? 'رقم الخاص بالشركة' : 'Company Phone'}
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                            />
                        </div>

                        {/* Company WhatsApp */}
                        <div className="relative w-full">
                            <WhatsAppIcon className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                            <Input variant="bare"
                                autoComplete="tel"
                                type="tel"
                                required
                                placeholder={lang === 'ar' ? 'رقم الواتساب الخاص بالشركة' : 'Company WhatsApp Number'}
                                aria-label={lang === 'ar' ? 'رقم الواتساب الخاص بالشركة' : 'Company WhatsApp Number'}
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                value={formData.whatsapp}
                                onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                            />
                        </div>

                        {/* Governorate */}
                        <div className="relative w-full">
                            <MapPin className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground/80 z-10 pointer-events-none`} />
                            <NativeSelect
                                required
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all appearance-none cursor-pointer relative z-0`}
                                value={formData.governorate}
                                onChange={(e) => setFormData({ ...formData, governorate: e.target.value })}
                            >
                                <option value="" disabled className="text-muted-foreground">
                                    {lang === 'ar' ? 'اختار المحافظة' : 'Select Governorate'}
                                </option>
                                {GOVERNORATES.map((gov) => (
                                    <option key={gov.value} value={gov.value}>
                                        {governorateLabel(gov.value, lang)}
                                    </option>
                                ))}
                            </NativeSelect>
                        </div>

                        {/* Password */}
                        <div className="relative md:col-span-2">
                            <Lock className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                            <Input variant="bare"
                                autoComplete="new-password"
                                type="password"
                                required
                                minLength={8}
                                placeholder={lang === 'ar' ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (at least 8 characters)'}
                                aria-label={lang === 'ar' ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (at least 8 characters)'}
                                className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                value={formData.password}
                                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                            />
                        </div>

                        <div className="md:col-span-2 flex items-start gap-3 text-sm text-muted-foreground">
                            <Checkbox
                                id="corporate-consent"
                                checked={agreed}
                                onCheckedChange={(value) => setAgreed(value === true)}
                                aria-label={t("common.consent_prefix")}
                                className="mt-0.5"
                            />
                            <label htmlFor="corporate-consent" className="cursor-pointer leading-relaxed">
                                {t("common.consent_prefix")}{" "}
                                <Link href="/terms" className="text-[#0066FF] font-bold hover:underline">
                                    {t("common.terms")}
                                </Link>{" "}
                                {t("common.consent_and")}{" "}
                                <Link href="/privacy" className="text-[#0066FF] font-bold hover:underline">
                                    {t("common.privacy_policy")}
                                </Link>
                                .
                            </label>
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="nexit-primary nexit-primary-lg md:col-span-2 w-full flex disabled:opacity-50 mt-2"
                        >
                            {isLoading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    <span>{lang === 'ar' ? 'تسجيل الشركة' : 'Register Company'}</span>
                                </>
                            )}
                        </button>
                    </form>

                    <div className="mt-8 text-center text-sm text-muted-foreground">
                        {lang === 'ar' ? 'لديك حساب بالفعل؟' : 'Already have an account?'}
                        <Link href="/login" className="text-[#0066FF] hover:underline mx-1">
                            {lang === 'ar' ? 'تسجيل الدخول' : 'Login'}
                        </Link>
                        <p className="mt-2">
                            {t("common.register_individual_q")}{" "}
                            <Link href="/register" className="text-[#0066FF] hover:underline mx-1">
                                {t("common.register_individual")}
                            </Link>
                        </p>
                    </div>
                </div>
            </motion.div>
        </div>
    )
}
