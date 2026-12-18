"use client"

import { useLanguage } from "@/lib/i18n/i18n-context"
import { PageHero } from "@/components/sections/page-hero"
import { PageSection } from "@/components/sections/page-section"
import { motion } from "framer-motion"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { LayoutDashboard, TrendingUp, BarChart3, PieChart, Layers, ArrowRight, ShieldCheck, Presentation, Lightbulb, Compass, Target } from "lucide-react"
import Image from "next/image"

export default function BIPage() {
    const { lang, t } = useLanguage()

    const biFeatures = [
        {
            icon: Compass, // This icon will need to be updated or imported if still used
            title: t("services_pages.accelerators.bi_details.features.market_title"),
            desc: t("services_pages.accelerators.bi_details.features.market_desc")
        },
        {
            icon: Target, // This icon will need to be updated or imported if still used
            title: t("services_pages.accelerators.bi_details.features.performance_title"),
            desc: t("services_pages.accelerators.bi_details.features.performance_desc")
        },
        {
            icon: Target, // Reuse icon or find better // This icon will need to be updated or imported if still used
            title: t("services_pages.accelerators.bi_details.features.customer_title"),
            desc: t("services_pages.accelerators.bi_details.features.customer_desc")
        },
        {
            icon: Presentation,
            title: t("services_pages.accelerators.bi_details.features.reporting_title"),
            desc: t("services_pages.accelerators.bi_details.features.reporting_desc")
        }
    ]

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="bg-background min-h-screen text-foreground">
            <PageHero
                title={t("services_pages.accelerators.bi_details.hero_title")}
                subtitle={t("services_pages.accelerators.bi_details.hero_subtitle")}
                cta={{ label: t("service_order.request_cta"), href: "/quotation/request?service=it-accelerators/business_intelligence" }}
            />

            <PageSection title={t("services_pages.accelerators.bi_details.overview_title")} columns={2}>
                <div className="flex flex-col justify-center">
                    <p className="text-xl text-muted-foreground leading-relaxed mb-8">
                        {t("services_pages.accelerators.bi_details.overview_content")}
                    </p>
                    <div className="flex items-center gap-4 text-[#0066FF]">
                        <Lightbulb className="w-6 h-6" />
                        <span className="font-bold tracking-tight uppercase">
                            {t("services_pages.accelerators.bi_details.badge")}
                        </span>
                    </div>
                </div>
                <div className="relative aspect-video rounded-3xl overflow-hidden bg-secondary border border-border group">
                    <Image
                        src="/services/it-accelerators/Business-Intelligence.jpg"
                        alt={t("services_pages.accelerators.bi_details.hero_title")}
                        fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        className="object-cover opacity-60 group-hover:scale-105 transition-transform duration-1000 group-hover:opacity-100"
                    />
                    <div className="absolute inset-0 bg-linear-to-t from-background via-transparent to-transparent z-10" />
                    <div className="absolute bottom-8 left-8 right-8 z-20">
                        <div className="flex items-center gap-3">
                            <div className="w-1 h-8 bg-[#0066FF] rounded-full" />
                            <span className="text-sm font-bold tracking-[0.2em] uppercase text-muted-foreground group-hover:text-primary transition-colors">
                                {t("services_pages.accelerators.bi_details.hero_title")}
                            </span>
                        </div>
                    </div>
                </div>
            </PageSection>

            <PageSection>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {biFeatures.map((feature, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                            whileHover={{ y: -5 }}
                            className="p-8 rounded-3xl bg-secondary border border-border hover:border-[#0066FF]/50 transition-all group"
                        >
                            <div className="w-12 h-12 rounded-xl bg-[#0066FF]/10 flex items-center justify-center text-[#0066FF] mb-6 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                <feature.icon className="w-6 h-6" />
                            </div>
                            <h3 className="text-xl font-bold mb-3 group-hover:text-[#0066FF] transition-colors">{feature.title}</h3>
                            <p className="text-muted-foreground text-sm leading-relaxed">{feature.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </PageSection>

            <NexBotAI />
        </main>
    )
}
