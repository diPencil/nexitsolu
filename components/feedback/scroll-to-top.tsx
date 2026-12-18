"use client"

import { useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ArrowUp } from "lucide-react"
import { usePathname } from "next/navigation"
import { useLanguage } from "@/lib/i18n/i18n-context"

export function ScrollToTop() {
    const [isVisible, setIsVisible] = useState(false)
    const pathname = usePathname()
    const { t, lang } = useLanguage()
    const hiddenOnProfile = pathname?.startsWith("/profile")

    useEffect(() => {
        const toggleVisibility = () => {
            if (window.scrollY > 500) {
                setIsVisible(true)
            } else {
                setIsVisible(false)
            }
        }

        window.addEventListener("scroll", toggleVisibility)
        return () => window.removeEventListener("scroll", toggleVisibility)
    }, [])

    const scrollToTop = () => {
        window.scrollTo({
            top: 0,
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        })
    }

    if (hiddenOnProfile) return null

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.button
                    initial={{ opacity: 0, scale: 0.5, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.5, y: 20 }}
                    onClick={scrollToTop}
                    className="fixed bottom-4 inset-s-4 md:bottom-8 md:inset-s-8 z-50 p-3 md:p-4 bg-[#0066FF] text-primary-foreground rounded-full shadow-[0_0_20px_rgba(0,102,255,0.4)] hover:bg-[#0052CC] hover:scale-110 active:scale-95 transition-all duration-300 group"
                    aria-label={t("common.scroll_to_top")}
                >
                    <ArrowUp className="w-5 h-5 md:w-6 md:h-6 group-hover:-translate-y-1 transition-transform" />
                </motion.button>
            )}
        </AnimatePresence>
    )
}
