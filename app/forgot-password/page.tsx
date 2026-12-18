"use client"

import { useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Mail, Loader2, KeyRound } from "lucide-react"
import { Button } from "@/components/ui/actions/button"
import { Input } from "@/components/ui/forms/input"
import { LanguageToggle } from "@/components/layout/language-toggle"
import { useLanguage } from "@/lib/i18n/i18n-context"

/**
 * R0 (A2-04): password recovery request page, styled exactly like
 * the login card it is reached from. The confirmation message is
 * the same whether or not the email has an account.
 */
export default function ForgotPasswordPage() {
    const { lang, t } = useLanguage()
    const [isLoading, setIsLoading] = useState(false)
    const [sent, setSent] = useState(false)
    const [error, setError] = useState("")
    const [email, setEmail] = useState("")

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsLoading(true)
        setError("")
        try {
            const res = await fetch("/api/auth/forgot-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, lang }),
            })
            if (res.ok) {
                setSent(true)
            } else {
                const data = await res.json().catch(() => null)
                setError(
                    (lang === "ar" && data?.errorAr) ||
                        data?.error ||
                        t("auth.somethingWrong")
                )
            }
        } catch {
            setError(t("auth.somethingWrong"))
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6 relative overflow-hidden" dir={lang === "ar" ? "rtl" : "ltr"}>
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
                <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-[#0066FF]/10 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-blue-900/10 rounded-full blur-[120px]" />
            </div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md relative z-10"
            >
                <div className="bg-card border border-border rounded-[2.5rem] p-8 md:p-12 shadow-2xl backdrop-blur-xl">
                    <div className="flex justify-end mb-4">
                        <LanguageToggle />
                    </div>
                    <div className="text-center mb-10">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#0066FF]/10 text-[#0066FF] mb-6">
                            <KeyRound className="w-8 h-8" />
                        </div>
                        <h1 className="text-3xl font-bold text-foreground mb-2">
                            {t("auth.forgotTitle")}
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            {t("auth.forgotSubtitle")}
                        </p>
                    </div>

                    {sent ? (
                        <p className="text-sm text-center border border-border bg-secondary py-4 px-4 rounded-2xl text-foreground">
                            {t("auth.resetSent")}
                        </p>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div className="relative">
                                <Mail className={`absolute top-4 ${lang === "ar" ? "right-4" : "left-4"} w-5 h-5 text-muted-foreground`} />
                                <Input
                                    variant="bare"
                                    type="email"
                                    required
                                    autoComplete="email"
                                    aria-label={t("auth.email")}
                                    placeholder={t("auth.email")}
                                    className={`w-full bg-secondary border border-border rounded-2xl py-4 ${lang === "ar" ? "pr-12 pl-6" : "pl-12 pr-6"} text-foreground focus:border-[#0066FF] outline-none transition-all placeholder:text-muted-foreground`}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>

                            {error && (
                                <p className="text-red-500 text-xs text-center border border-red-500/20 bg-red-500/5 py-3 rounded-xl">
                                    {error}
                                </p>
                            )}

                            <Button
                                type="submit"
                                disabled={isLoading}
                                className="w-full h-14 rounded-2xl bg-[#0066FF] hover:bg-blue-600 text-white font-bold text-lg transition-all shadow-[0_0_30px_rgba(0,102,255,0.2)]"
                            >
                                {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : t("auth.sendResetLink")}
                            </Button>
                        </form>
                    )}

                    <div className="mt-8 text-center pt-8 border-t border-border">
                        <Link href="/login" className="text-[#0066FF] font-bold hover:underline text-sm">
                            {t("auth.backToLogin")}
                        </Link>
                    </div>
                </div>
            </motion.div>
        </div>
    )
}
