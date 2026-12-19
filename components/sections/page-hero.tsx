"use client"

import { motion } from "framer-motion"
import { useLanguage } from "@/lib/i18n/i18n-context"
import Link from "next/link"

interface PageHeroProps {
    title: string
    subtitle: string
    cta?: { label: string; href: string }
}

export function PageHero({ title, subtitle, cta }: PageHeroProps) {
    const { lang } = useLanguage()

    return (
        <section className="relative pt-28 pb-10 md:pt-36 md:pb-14 px-6 overflow-hidden bg-bg-primary">
            {/* Background Decoration */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-page h-full -z-10 pointer-events-none">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-accent/5 rounded-full blur-[140px]" />
                <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-accent/3 rounded-full blur-[140px]" />
            </div>

            <div className="max-w-4xl mx-auto text-center relative z-10">
                <motion.h1
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="text-3xl md:text-4xl lg:text-5xl font-semibold mb-4 leading-tight text-text-primary tracking-tight"
                >
                    {title}
                </motion.h1>
                <motion.p
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                    className="text-lg md:text-xl text-text-secondary max-w-2xl mx-auto leading-relaxed mb-6"
                >
                    {subtitle}
                </motion.p>
                {cta && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                    >
                        <Link
                            href={cta.href}
                            className="nexit-primary nexit-primary-lg"
                        >
                            {cta.label}
                        </Link>
                    </motion.div>
                )}
            </div>
        </section>
    )
}
