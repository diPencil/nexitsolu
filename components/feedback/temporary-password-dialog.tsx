"use client"

import { useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { KeyRound, Copy, X } from "lucide-react"
import { toast } from "sonner"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Button } from "@/components/ui/actions/button"

interface TemporaryPasswordDialogProps {
    password: string | null
    onClose: () => void
}

/**
 * Shows a server-generated temporary password exactly once. The parent owns
 * the value in state and must clear it in onClose so it does not linger.
 */
export function TemporaryPasswordDialog({ password, onClose }: TemporaryPasswordDialogProps) {
    const { t } = useLanguage()
    const closeRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        if (!password) return
        closeRef.current?.focus()
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose()
        }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [password])

    const copyPassword = async () => {
        if (!password) return
        try {
            await navigator.clipboard.writeText(password)
            toast.success(t("admin.phase0.copied"))
        } catch {
            toast.error(t("admin.phase0.copy_failed"))
        }
    }

    return (
        <AnimatePresence>
            {password ? (
                <div className="fixed inset-0 z-9999 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                    />
                    <motion.div
                        initial={{ scale: 0.85, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.85, opacity: 0, y: 20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className="relative w-full max-w-sm bg-popover border border-border rounded-3xl shadow-2xl overflow-hidden"
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={t("admin.phase0.temp_password_title")}
                    >
                        <Button variant="bare"
                            ref={closeRef}
                            onClick={onClose}
                            className="absolute top-4 inset-e-4 p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all z-10"
                            aria-label={t("admin.phase0.close")}
                        >
                            <X className="w-4 h-4" />
                        </Button>
                        <div className="p-6 pt-8 text-center relative z-20">
                            <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center bg-[#0066FF]/10 border border-[#0066FF]/20">
                                <KeyRound className="w-7 h-7 text-[#0066FF]" />
                            </div>
                            <h2 className="text-xl font-bold text-foreground mb-2">
                                {t("admin.phase0.temp_password_title")}
                            </h2>
                            <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                                {t("admin.phase0.temp_password_warning")}
                            </p>
                            <code
                                dir="ltr"
                                className="block w-full break-all rounded-2xl border border-border bg-secondary px-4 py-3 text-sm font-bold text-foreground mb-5 select-all"
                            >
                                {password}
                            </code>
                            <div className="grid grid-cols-2 gap-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={copyPassword}
                                    className="h-12 rounded-2xl font-bold text-sm"
                                >
                                    <Copy className="w-4 h-4 me-2" />
                                    {t("admin.phase0.copy")}
                                </Button>
                                <Button
                                    type="button"
                                    onClick={onClose}
                                    className="h-12 rounded-2xl font-bold text-sm"
                                >
                                    {t("admin.phase0.close")}
                                </Button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            ) : null}
        </AnimatePresence>
    )
}
