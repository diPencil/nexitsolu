"use client"

import { Suspense, useState } from "react"
import { signIn } from "next-auth/react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { motion } from "framer-motion"
import { Lock, User, Loader2, Eye, EyeOff } from "lucide-react"
import { Button } from "@/components/ui/actions/button"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { LanguageToggle } from "@/components/layout/language-toggle"
import { Input } from "@/components/ui/forms/input"

/**
 * R0 (A2-04): honour a validated same-site redirect after login
 * (checkout sends guests here with ?redirect=/store/checkout).
 * Anything that is not a plain local path falls back to /store,
 * so the parameter cannot become an open redirect.
 */
function safeRedirect(value: string | null): string {
    if (!value) return "/store"
    if (!value.startsWith("/") || value.startsWith("//")) return "/store"
    if (value.includes("\\") || value.includes(":")) return "/store"
    if (value.startsWith("/login") || value.startsWith("/register")) return "/store"
    return value
}

function LoginForm() {
    const { lang, t } = useLanguage()
    const router = useRouter()
    const searchParams = useSearchParams()
    const redirectTo = safeRedirect(searchParams.get("redirect"))
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [formData, setFormData] = useState({
        identifier: "",
        password: ""
    })

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsLoading(true)
        setError("")

        try {
            const res = await signIn("credentials", {
                ...formData,
                redirect: false
            })

            if (res?.error) {
                if (res.error.includes("RATE_LIMITED")) {
                    setError(lang === 'ar' ? "محاولات تسجيل دخول كثيرة جداً. انتظر حوالي 15 دقيقة ثم حاول مرة أخرى." : "Too many login attempts. Wait about 15 minutes and try again.")
                } else if (res.error.includes("COMPANY_PENDING_ACTIVATION")) {
                    setError(t("auth.companyPendingActivation"))
                } else if (res.error.includes("ACCOUNT_PENDING_VERIFICATION")) {
                    setError(t("auth.pendingVerification"))
                } else if (res.error.includes("ACCOUNT_BLOCKED")) {
                    setError(lang === 'ar' ? "هذا الحساب محظور. تواصل مع الدعم." : "This account is blocked. Contact support.")
                } else {
                    setError(lang === 'ar' ? "فشل تسجيل الدخول. تأكد من البيانات." : "Login failed. Check your credentials.")
                }
            } else {
                router.push(redirectTo)
                router.refresh()
            }
        } catch (err) {
            setError(lang === 'ar' ? "حدث خطأ ما." : "Something went wrong.")
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6 relative overflow-hidden" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            {/* Background Effects */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-[#0066FF]/10 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-blue-900/10 rounded-full blur-[120px]" />
            </div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md relative z-10"
            >
                <div className="bg-card border border-border rounded-[2.5rem] p-8 md:p-12 backdrop-blur-xl">
                    <div className="flex justify-end mb-4">
                        <LanguageToggle />
                    </div>
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#0066FF]/10 text-[#0066FF] mb-6">
                            <Image src="/favicon.png" alt="NexIT" width={40} height={40} className="w-10 h-10 object-contain" priority />
                        </div>
                        <h1 className="text-3xl font-bold text-foreground mb-2">
                            {lang === 'ar' ? 'مرحباً بعودتك' : 'Welcome Back'}
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            {lang === 'ar' ? 'سجل دخولك للوصول إلى حسابك' : 'Sign in to access your account'}
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-4">
                            <div className="relative">
                                <User className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                                <Input variant="bare"
                                    autoComplete="username"
                                type="text"
                                    required
                                    placeholder={lang === 'ar' ? 'البريد أو اسم المستخدم' : 'Email or Username'}
                                aria-label={lang === 'ar' ? 'البريد أو اسم المستخدم' : 'Email or Username'}
                                    className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-6 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                    value={formData.identifier}
                                    onChange={(e) => setFormData({ ...formData, identifier: e.target.value })}
                                />
                            </div>
                            <div className="relative">
                                <Lock className={`absolute top-4 inset-s-4 w-5 h-5 text-muted-foreground`} />
                                <Input variant="bare"
                                    type={showPassword ? "text" : "password"}
                                    required
                                    placeholder={lang === 'ar' ? 'كلمة المرور' : 'Password'}
                                aria-label={lang === 'ar' ? 'كلمة المرور' : 'Password'}
                                    className={`w-full bg-secondary border border-border rounded-2xl py-4 ps-12 pe-14 text-foreground focus:border-[#0066FF] transition-all placeholder:text-muted-foreground`}
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((value) => !value)}
                                    className={`absolute top-1/2 -translate-y-1/2 ${lang === 'ar' ? 'left-4' : 'right-4'} text-muted-foreground hover:text-[#0066FF] transition-colors`}
                                    aria-label={showPassword ? (lang === 'ar' ? 'إخفاء كلمة المرور' : 'Hide password') : (lang === 'ar' ? 'إظهار كلمة المرور' : 'Show password')}
                                >
                                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <p className="text-red-500 text-xs text-center border border-red-500/20 bg-red-500/5 py-3 rounded-xl">
                                {error}
                            </p>
                        )}

                        <Button
                            type="submit"
                            disabled={isLoading}
                            className="w-full h-14 rounded-2xl bg-[#0066FF] hover:bg-blue-600 text-white font-bold text-lg transition-all group"
                        >
                            {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : (
                                <span className="flex items-center gap-2">
                                    {lang === 'ar' ? 'دخول' : 'Sign In'}
                                </span>
                            )}
                        </Button>
                    </form>

                    <div className="mt-4 text-center">
                        <Link href="/forgot-password" className="text-[#0066FF] text-sm font-bold hover:underline">
                            {t("auth.forgotPassword")}
                        </Link>
                    </div>

                    <div className="mt-8 text-center pt-8 border-t border-border">
                        <p className="text-muted-foreground text-sm">
                            {lang === 'ar' ? 'ليس لديك حساب؟' : "Don't have an account?"}{" "}
                            <Link href="/register" className="text-[#0066FF] font-bold hover:underline">
                                {lang === 'ar' ? 'أنشئ حساباً الآن' : 'Create one now'}
                            </Link>
                        </p>
                        <p className="text-muted-foreground text-sm mt-2">
                            {t("common.register_corporate_q")}{" "}
                            <Link href="/register/corporate" className="text-[#0066FF] font-bold hover:underline">
                                {t("common.register_corporate")}
                            </Link>
                        </p>
                    </div>
                </div>
            </motion.div>
        </div>
    )
}

export default function LoginPage() {
    return (
        <Suspense>
            <LoginForm />
        </Suspense>
    )
}
