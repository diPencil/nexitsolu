"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import {
    ArrowUpRight,
    Code2,
    Headset,
    Monitor,
    Paintbrush,
    Rocket,
    Server,
    Send,
} from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { PageHero } from "@/components/sections/page-hero"
import { PageSection } from "@/components/sections/page-section"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { Card } from "@/components/ui/data-display/card"
import { SERVICE_CATEGORIES, serviceOrderHref } from "@/lib/shared/service-catalog"

const CATEGORY_ICONS: Record<string, typeof Paintbrush> = {
    digital: Paintbrush,
    hardware: Monitor,
    "hosting-vps": Server,
    "it-accelerators": Rocket,
    software: Code2,
    "managed-it": Headset,
}

export default function ServicesClient() {
    const { lang, t } = useLanguage()

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="bg-bg-primary min-h-screen text-text-primary overflow-hidden">
            <PageHero
                badge={t("service_order.index_badge")}
                title={t("service_order.index_title")}
                subtitle={t("service_order.index_subtitle")}
                cta={{
                    label: t("service_order.request_category_cta"),
                    href: "/quotation/request",
                }}
            />

            <PageSection className="pb-32!">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
                    {SERVICE_CATEGORIES.map((category, i) => {
                        const Icon = CATEGORY_ICONS[category.slug] ?? Rocket
                        return (
                            <motion.div
                                key={category.slug}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.08 }}
                                className="h-full"
                            >
                                <Card className="h-full p-0 overflow-hidden border-border-color hover:border-accent/40 bg-bg-secondary/20 transition-all duration-700 flex flex-col shadow-2xl hover:shadow-4xl relative">
                                    <div className="p-10 md:p-12 flex flex-col grow">
                                        <div className="w-16 h-16 rounded-[1.25rem] bg-bg-primary border border-border-color flex items-center justify-center text-accent mb-10 shadow-xl">
                                            <Icon className="w-8 h-8" />
                                        </div>
                                        <h2 className="text-2xl md:text-3xl font-black text-text-primary mb-6 tracking-tighter leading-tight">
                                            {t(category.labelKey)}
                                        </h2>
                                        <p className="text-text-secondary text-lg leading-relaxed font-medium opacity-80 mb-8">
                                            {t(category.heroSubtitleKey)}
                                        </p>

                                        {category.details.length > 0 && (
                                            <ul className="space-y-3 mb-10">
                                                {category.details.map((item) => (
                                                    <li key={item.slug} className="flex items-center justify-between gap-3">
                                                        <Link
                                                            href={item.href}
                                                            className="text-text-primary font-bold hover:text-accent transition-colors"
                                                        >
                                                            {t(item.labelKey)}
                                                        </Link>
                                                        <Link
                                                            href={serviceOrderHref(item.slug)}
                                                            className="shrink-0 text-xs font-black uppercase tracking-widest text-accent hover:underline"
                                                        >
                                                            {t("service_order.request_cta")}
                                                        </Link>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}

                                        <div className="mt-auto flex flex-wrap gap-3 pt-6 border-t border-border-color/50">
                                            <Link
                                                href={category.href}
                                                className="inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 border-border-color font-black text-sm hover:border-accent hover:text-accent transition-all"
                                            >
                                                {t("service_order.view_category")}
                                                <ArrowUpRight className={`w-4 h-4 ${lang === "ar" ? "-scale-x-100" : ""}`} />
                                            </Link>
                                            <Link
                                                href={serviceOrderHref(category.slug)}
                                                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-accent text-white font-black text-sm hover:bg-accent/90 transition-all"
                                            >
                                                <Send className="w-4 h-4" />
                                                {t("service_order.request_category_cta")}
                                            </Link>
                                        </div>
                                    </div>
                                </Card>
                            </motion.div>
                        )
                    })}
                </div>
            </PageSection>

            <NexBotAI />
        </main>
    )
}
