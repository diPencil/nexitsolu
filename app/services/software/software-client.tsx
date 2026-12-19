"use client"

import { useLanguage } from "@/lib/i18n/i18n-context"
import { PageHero } from "@/components/sections/page-hero"
import { PageSection } from "@/components/sections/page-section"
import { motion } from "framer-motion"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { Code2, Database, Layout, Smartphone, ShieldCheck, ArrowUpRight, Zap } from "lucide-react"
import { Card } from "@/components/ui/data-display/card"
import Link from "next/link"
import Image from "next/image"

export default function SoftwareServices() {
    const { lang, t } = useLanguage()

    const systems = [
        { key: "erp", icon: Database, image: "/services/software/Enterprise-Resource-Planning-(ERP-Systems).jpg" },
        { key: "crm", icon: Layout, image: "/services/software/Customer-Relationship-Management-(CRM).jpg" },
        { key: "automation", icon: Code2, image: "/services/software/Business-Process-Automation-(BPA).jpg" },
        { key: "custom", icon: ShieldCheck, image: "/services/software/Custom-Application-&-Platform-Development.jpg" },
        { key: "hrm", icon: Smartphone, image: "/services/software/Human-Resource-Management-(HRM).jpg" },
        { key: "bms", icon: Layout, image: "/services/software/Business-Management-System-(BMS).jpg" },
    ]

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="bg-bg-primary min-h-screen text-text-primary overflow-hidden">
            <PageHero
                title={t("services_pages.software.hero_title")}
                subtitle={t("services_pages.software.hero_subtitle")}
                cta={{ label: t("service_order.request_cta"), href: "/quotation/request?service=software" }}
            />

            {/* Software Systems Grid */}
            <PageSection className="pb-12!">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
                    {systems.map((system, i) => (
                        <motion.div
                            key={system.key}
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                            className="flex flex-col"
                        >
                            <Link href={`/services/software/${system.key}`} className="block grow group">
                                <Card className="h-full p-0 overflow-hidden border-border-color hover:border-accent/40 bg-bg-secondary/20 transition-all duration-700 flex flex-col hover:shadow-4xl relative">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full blur-3xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />
                                    
                                    <div className="p-5 md:p-6 flex flex-col grow">
                                        <h3 className="text-xl md:text-2xl font-semibold text-text-primary mb-3 group-hover:text-accent transition-colors tracking-tighter leading-tight uppercase">
                                            {t(`services_pages.software.${system.key}`)}
                                        </h3>
                                        <p className="text-text-secondary text-lg leading-relaxed grow mb-4 max-w-sm font-medium opacity-70 group-hover:opacity-100 transition-opacity">
                                            {t(`services_pages.software.${system.key}_desc`)}
                                        </p>

                                        <div className="relative aspect-16/10 w-full rounded-[2.5rem] overflow-hidden border border-border-color bg-bg-primary group-hover:border-accent/40 transition-all duration-700">
                                            <Image
                                                src={system.image}
                                                alt={system.key}
                                                fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
 className="object-cover group-hover:scale-110 transition-all duration-1000"
                                            />
                                            
                                            <div className="absolute bottom-6 right-6 p-4 rounded-2xl bg-accent text-white opacity-0 group-hover:opacity-100 transform translate-y-4 group-hover:translate-y-0 transition-all duration-700">
                                                <ArrowUpRight className="w-6 h-6" />
                                            </div>
                                        </div>
                                    </div>
                                </Card>
                            </Link>
                            <Link
                                href={`/quotation/request?service=software/${system.key}`}
                                className="mt-4 inline-flex items-center justify-center gap-2 w-full px-6 py-3 rounded-full border-2 border-border-color font-black text-sm text-text-primary hover:border-accent hover:text-accent transition-all"
                            >
                                {t("service_order.request_cta")}
                            </Link>
                        </motion.div>
                    ))}
                </div>
            </PageSection>

            {/* Custom Engineering Section */}
            <PageSection className="bg-bg-secondary/30 border-y border-border-color py-14!" columns={2}>
                <div className="flex flex-col justify-center lg:pe-8 order-2 lg:order-1 space-y-6">
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                    >
                        <h2 className="text-2xl md:text-4xl font-bold text-text-primary mb-5 tracking-tighter leading-[0.95]">
                            {t("services_pages.software.impact.title")}<br/>
                            <span className="text-accent">{t("services_pages.software.impact.subtitle")}</span>
                        </h2>
                        <p className="text-xl md:text-2xl text-text-secondary mb-6 leading-relaxed max-w-2xl font-medium opacity-80">
                            {t("services_pages.software.impact.content")}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {[
                                { icon: Smartphone, key: "mobile" },
                                { icon: Database, key: "cloud" },
                                { icon: Zap, key: "bpa" }
                            ].map((item, idx) => (
                                <motion.div 
                                    key={idx} 
                                    initial={{ opacity: 0, y: 10 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    transition={{ delay: idx * 0.1 }}
                                    className="flex items-center gap-6 group/badge"
                                >
                                    <span className="text-text-primary text-sm font-black uppercase tracking-widest group-hover/badge:text-accent transition-colors">
                                        {t(`services_pages.software.impact.badges.${item.key}`)}
                                    </span>
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                </div>
                <div className="relative order-1 lg:order-2 flex items-center justify-center">
                    <div className="absolute inset-0 bg-accent/5 blur-[120px] pointer-events-none" />
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        className="relative aspect-square md:aspect-auto w-full h-full min-h-[500px] rounded-[3rem] overflow-hidden border border-border-color group shadow-4xl"
                    >
                        <Image
                            src="/services/software/Custom-Development.jpg"
                            alt={t("services_pages.software.hero_title")}
                            fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
 className="object-cover group-hover:scale-105 transition-transform duration-1000"
                        />
                    </motion.div>
                </div>
            </PageSection>

            <NexBotAI />
        </main>
    )
}
