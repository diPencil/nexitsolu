"use client"

import { useLanguage } from "@/lib/i18n/i18n-context"
import { PageHero } from "@/components/sections/page-hero"
import { PageSection } from "@/components/sections/page-section"
import { motion } from "framer-motion"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { Briefcase, Lightbulb, Target, Users, ArrowRight, ShieldCheck, Compass } from "lucide-react"
import Image from "next/image"

export default function ConsultingPage() {
    const { lang, t } = useLanguage()

    const consultingFeatures = [
        {
            icon: Briefcase,
            title: t("services_pages.accelerators.consulting_details.features.strategy_title"),
            desc: t("services_pages.accelerators.consulting_details.features.strategy_desc")
        },
        {
            icon: Lightbulb,
            title: t("services_pages.accelerators.consulting_details.features.audit_title"),
            desc: t("services_pages.accelerators.consulting_details.features.audit_desc")
        },
        {
            icon: Target,
            title: t("services_pages.accelerators.consulting_details.features.compliance_title"),
            desc: t("services_pages.accelerators.consulting_details.features.compliance_desc")
        },
        {
            icon: Users,
            title: t("services_pages.accelerators.consulting_details.features.transformation_title"),
            desc: t("services_pages.accelerators.consulting_details.features.transformation_desc")
        }
    ]

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="bg-background min-h-screen text-foreground">
            <PageHero
                title={t("services_pages.accelerators.consulting_details.hero_title")}
                subtitle={t("services_pages.accelerators.consulting_details.hero_subtitle")}
                cta={{ label: t("service_order.request_cta"), href: "/quotation/request?service=it-accelerators/consulting" }}
            />

            <PageSection title={t("services_pages.accelerators.consulting_details.overview_title")} columns={2}>
                <div className="flex flex-col justify-center">
                    <p className="text-xl text-muted-foreground leading-relaxed mb-4">
                        {t("services_pages.accelerators.consulting_details.overview_content")}
                    </p>
                </div>
                <div className="relative aspect-video rounded-3xl overflow-hidden bg-secondary border border-border group">
                    <Image
                        src="/services/it-accelerators/IT-Consulting.jpg"
                        alt={t("services_pages.accelerators.consulting_details.hero_title")}
                        fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
 className="object-cover group-hover:scale-105 transition-transform duration-1000"
                    />
                </div>
            </PageSection>

            <PageSection>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {consultingFeatures.map((feature, i) => (
                        <motion.div
                            key={i}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                            whileHover={{ y: -5 }}
                            className="p-5 md:p-6 rounded-3xl bg-secondary border border-border hover:border-[#0066FF]/50 transition-all group"
                        >
                            <h3 className="text-lg font-semibold mb-2 group-hover:text-[#0066FF] transition-colors">{feature.title}</h3>
                            <p className="text-muted-foreground text-sm leading-relaxed">{feature.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </PageSection>

            <NexBotAI />
        </main>
    )
}
