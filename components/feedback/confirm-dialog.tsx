"use client"

import { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/actions/button"
import { AlertTriangle, Trash2, X } from "lucide-react"

interface ConfirmDialogProps {
    isOpen: boolean
    title?: string
    message?: string
    confirmText?: string
    cancelText?: string
    danger?: boolean
    icon?: React.ReactNode
    onConfirm: () => void
    onCancel: () => void
}

export function ConfirmDialog({
    isOpen,
    title = "Are you sure?",
    message = "This action cannot be undone.",
    confirmText = "Confirm",
    cancelText = "Cancel",
    danger = true,
    icon,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    const [busy, setBusy] = useState(false)
    const cancelRef = useRef<HTMLButtonElement>(null)
    const previouslyFocused = useRef<HTMLElement | null>(null)

    useEffect(() => {
        if (!isOpen) return
        setBusy(false)
        previouslyFocused.current = document.activeElement as HTMLElement | null
        cancelRef.current?.focus()
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onCancel()
        }
        document.addEventListener("keydown", onKey)
        return () => {
            document.removeEventListener("keydown", onKey)
            previouslyFocused.current?.focus?.()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen])

    const handleConfirm = () => {
        if (busy) return
        setBusy(true)
        onConfirm()
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-9999 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                        onClick={onCancel}
                    />

                    {/* Dialog */}
                    <motion.div
                        initial={{ scale: 0.85, opacity: 0, y: 20 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.85, opacity: 0, y: 20 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className="relative w-full max-w-sm bg-popover border border-border rounded-3xl shadow-2xl overflow-hidden"
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={title}
                        aria-describedby="confirm-dialog-message"
                    >
                        {/* Glow */}
                        <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-40 h-20 blur-[60px] pointer-events-none ${danger ? 'bg-red-500/20' : 'bg-[#0066FF]/20'}`} />

                        {/* Close X */}
                        <Button variant="bare"
                            onClick={onCancel}
                            aria-label={cancelText}
                            className="absolute top-4 inset-e-4 p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all z-10"
                        >
                            <X className="w-4 h-4" />
                        </Button>

                        <div className="p-6 pt-8 text-center relative z-20">
                            {/* Icon */}
                            <div className={`w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center ${danger ? 'bg-red-500/10 border border-red-500/20' : 'bg-[#0066FF]/10 border border-[#0066FF]/20'}`}>
                                {icon || (danger
                                    ? <Trash2 className="w-7 h-7 text-red-400" />
                                    : <AlertTriangle className="w-7 h-7 text-[#0066FF]" />
                                )}
                            </div>

                            {/* Title */}
                            <h2 className="text-xl font-bold text-foreground mb-2">{title}</h2>

                            {/* Message */}
                            <p id="confirm-dialog-message" className="text-sm text-muted-foreground leading-relaxed mb-8">{message}</p>

                            {/* Buttons */}
                            <div className="grid grid-cols-2 gap-3">
                                <Button variant="bare"
                                    ref={cancelRef}
                                    onClick={onCancel}
                                    disabled={busy}
                                    className="h-12 rounded-2xl border border-border text-muted-foreground hover:text-foreground hover:bg-accent transition-all font-bold text-sm disabled:opacity-50"
                                >
                                    {cancelText}
                                </Button>
                                <Button variant="bare"
                                    onClick={handleConfirm}
                                    disabled={busy}
                                    aria-busy={busy}
                                    className={`h-12 rounded-2xl font-bold text-sm text-foreground transition-all ${danger
                                        ? 'bg-red-500 hover:bg-red-400 shadow-[0_0_25px_rgba(239,68,68,0.3)] hover:shadow-[0_0_35px_rgba(239,68,68,0.4)]'
                                        : 'bg-[#0066FF] hover:bg-blue-500 shadow-[0_0_25px_rgba(0,102,255,0.3)]'
                                    }`}
                                >
                                    {confirmText}
                                </Button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )
}
