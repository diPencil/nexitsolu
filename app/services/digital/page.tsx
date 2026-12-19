"use client"

import { useLanguage } from "@/lib/i18n/i18n-context"
import { PageHero } from "@/components/sections/page-hero"
import { PageSection } from "@/components/sections/page-section"
import { motion } from "framer-motion"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { Paintbrush, Video, Play, Camera, ArrowUpRight, Zap, Sparkles } from "lucide-react"
import { Card } from "@/components/ui/data-display/card"
import Image from "next/image"
import Link from "next/link"

export default function DigitalServices() {
    const { lang, t } = useLanguage()

    const services = [
        { key: "graphic_design", icon: Paintbrush, image: "/services/digital/Graphic-Design---Visual-Identity.jpg" },
        { key: "social_media", icon: Camera, image: "/services/digital/Social-Media-Managment.jpg" },
        { key: "ux_ui", icon: Paintbrush, image: "/services/digital/UXUI-Design-Pilot.jpg" },
        { key: "video", icon: Video, image: "/services/digital/Professional-Video-Production.jpg" },
        { key: "motion", icon: Play, image: "/services/digital/3D-Motion-Graphics-&-Animation.jpg" },
        { key: "marketing", icon: Camera, image: "/services/digital/Digital-Marketing-Strategy.jpg" },
        { key: "design", icon: Paintbrush, image: "/services/digital/UXUI-Design-Pilot.jpg" },
    ]

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="bg-bg-primary min-h-screen text-text-primary overflow-hidden">
            <PageHero
                title={t("services_pages.digital.hero_title")}
                subtitle={t("services_pages.digital.hero_subtitle")}
                cta={{ label: t("service_order.request_cta"), href: "/quotation/request?service=digital" }}
            />

            {/* Digital Media Grid */}
            <PageSection className="pb-12!">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
                    {services.map((service, i) => (
                        <motion.div
                            key={service.key}
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                            className="flex flex-col"
                        >
                            <Link href={`/services/digital/${service.key.replace(/_/g, '-')}`} className="block grow group">
                                <Card className="h-full p-0 overflow-hidden border-border-color hover:border-accent/40 bg-bg-secondary/20 transition-all duration-700 flex flex-col hover:shadow-4xl relative">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full blur-3xl pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity" />
                                    
                                    <div className="p-5 md:p-6 flex flex-col grow">
                                        <h3 className="text-xl md:text-2xl font-semibold text-text-primary mb-3 group-hover:text-accent transition-colors tracking-tighter leading-tight uppercase">
                                            {service.key === "design" ? t("services_pages.digital.design_details.hero_title") : t(`services_pages.digital.${service.key}`)}
                                        </h3>
                                        <p className="text-text-secondary text-lg leading-relaxed grow mb-4 max-w-sm font-medium opacity-70 group-hover:opacity-100 transition-opacity">
                                            {service.key === "design" ? t("services_pages.digital.design_details.hero_subtitle") : t(`services_pages.digital.${service.key}_desc`)}
                                        </p>

                                        <div className="relative aspect-16/10 w-full rounded-[2.5rem] overflow-hidden border border-border-color bg-bg-primary group-hover:border-accent/40 transition-all duration-700">
                                            <Image
                                                src={service.image}
                                                alt={service.key}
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
                                href={`/quotation/request?service=digital/${service.key.replace(/_/g, '-')}`}
                                className="mt-4 inline-flex items-center justify-center gap-2 w-full px-6 py-3 rounded-full border-2 border-border-color font-black text-sm text-text-primary hover:border-accent hover:text-accent transition-all"
                            >
                                {t("service_order.request_cta")}
                            </Link>
                        </motion.div>
                    ))}
                </div>
            </PageSection>

            {/* Creative Banner */}
            <section className="py-14! relative overflow-hidden bg-bg-secondary/30 border-y border-border-color text-center">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(0,102,255,0.08),transparent_70%)] pointer-events-none" />
                <div className="absolute inset-0 bg-accent/3 blur-[140px] pointer-events-none" />
                
                <div className="max-w-7xl mx-auto px-6 relative z-10">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        className="w-24 h-24 rounded-3xl bg-accent/10 flex items-center justify-center mx-auto mb-6 border border-accent/20 group transition-all duration-700"
                    >
                        <Sparkles className="w-12 h-12 text-accent" />
                    </motion.div>
                    <motion.h2 
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 0.1, y: 0 }}
                        viewport={{ once: true }}
                        className="text-6xl md:text-9xl font-black text-text-primary uppercase tracking-tighter mb-4 select-none opacity-5 leading-none transition-opacity duration-1000"
                    >
                        {t("services_pages.digital.impact.title")}
                    </motion.h2>
                    <motion.p 
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        className="text-3xl md:text-5xl font-black text-text-primary max-w-5xl mx-auto leading-tight tracking-tight mb-6"
                    >
                        &quot;{t("services_pages.digital.impact.subtitle")}&quot;
                    </motion.p>
                    <div className="w-32 h-2 bg-accent mx-auto rounded-full shadow-[0_0_20px_rgba(0,102,255,0.4)]" />
                </div>
            </section>

            <NexBotAI />
        </main>
    )
}
