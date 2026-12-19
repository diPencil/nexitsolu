"use client"

import Link from "next/link"
import { useState } from "react"
import {
    ArrowUpRight,
    Code2,
    Headset,
    Monitor,
    Paintbrush,
    Rocket,
    Server,
    ChevronRight, Palette, MessagesSquare, PanelsTopLeft, PenTool, Video, Box, Megaphone,
    Network, Wrench, Cctv, MapPin, Laptop, Globe, Cloud, Mail, ArrowRightLeft, HardDrive,
    Workflow, ChartNoAxesCombined, ChartPie, BriefcaseBusiness, CloudUpload, Blocks,
    Users, Braces, Contact, Building2,
} from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { NexBotAI } from "@/components/chat/nexbot-ai"
import { Button } from "@/components/ui/actions/button"
import { SERVICE_CATEGORIES, serviceOrderHref } from "@/lib/shared/service-catalog"

const CATEGORY_ICONS: Record<string, typeof Paintbrush> = {
    digital: Paintbrush,
    hardware: Monitor,
    "hosting-vps": Server,
    "it-accelerators": Rocket,
    software: Code2,
    "managed-it": Headset,
}

const SERVICE_ICONS: Record<string, typeof Paintbrush> = {
    "graphic-design": Palette, "social-media": MessagesSquare, "ux-ui": PanelsTopLeft,
    design: PenTool, video: Video, motion: Box, marketing: Megaphone,
    servers: Server, networks: Network, maintenance: Wrench, cctv: Cctv,
    field_support: MapPin, workstations: Laptop, buying: Globe, vps: Server,
    cloud: Cloud, email: Mail, migration: ArrowRightLeft, dedicated: HardDrive,
    automation: Workflow, analytics: ChartNoAxesCombined, business_intelligence: ChartPie,
    consulting: BriefcaseBusiness, managed_it: Headset, cloud_transformation: CloudUpload,
    erp: Blocks, crm: Users, custom: Braces, hrm: Contact, bms: Building2,
}

function ServiceWave() {
    return (
        <svg aria-hidden="true" viewBox="0 0 360 160" preserveAspectRatio="none"
            className="pointer-events-none absolute inset-y-0 end-0 h-full w-2/5 text-accent opacity-25 sm:opacity-80 rtl:-scale-x-100 [mask-image:linear-gradient(to_right,transparent,black_70%)]"
            fill="none" stroke="currentColor" strokeWidth="0.9">
            {Array.from({ length: 32 }, (_, i) => (
                <path key={i} d={`M0 ${90+i*2} C120 ${180-i*4} 135 ${-110+i*9} 235 ${62+i*2} S360 ${90-i*6} 420 ${20+i*3}`} />
            ))}
        </svg>
    )
}

export default function ServicesClient() {
    const { lang, t } = useLanguage()
    const [selected, setSelected] = useState(SERVICE_CATEGORIES[0].slug)

    return (
        <main dir={lang === "ar" ? "rtl" : "ltr"} className="min-h-screen bg-bg-primary text-text-primary">
            <div className="mx-auto max-w-7xl px-4 pt-28 pb-32 sm:px-8 md:pt-36">
                <header className="mb-6 flex flex-wrap items-center justify-between gap-4 md:mb-9">
                    <div>
                        <h1 className="text-2xl font-semibold ltr:tracking-tight md:text-4xl">{t("service_order.index_badge")}</h1>
                        <p className="mt-2 text-sm text-text-secondary md:text-base">{t("service_order.index_subtitle")}</p>
                    </div>
                    <Button asChild>
                        <Link href="/quotation/request">{t("service_order.request_category_cta")}</Link>
                    </Button>
                </header>

                <div className="grid items-start gap-5 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-8">
                    <div role="group" aria-label={t("service_order.all_services")}
                        className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1 lg:[@media(min-height:35rem)]:sticky lg:top-28">
                        {SERVICE_CATEGORIES.map(category => {
                            const Icon = CATEGORY_ICONS[category.slug] ?? Rocket
                            const active = category.slug === selected
                            return (
                                <Button key={category.slug} variant="bare" type="button"
                                    aria-pressed={active} aria-controls={category.slug}
                                    onClick={() => setSelected(category.slug)}
                                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2 py-3 text-start text-xs font-semibold transition-colors sm:gap-3 sm:px-4 sm:text-sm lg:min-h-16 lg:text-base ${active
                                        ? "border-accent bg-accent text-white"
                                        : "border-border-color bg-card hover:border-accent/60 hover:bg-accent/5"}`}>
                                    <Icon aria-hidden className={`size-5 shrink-0 ${active ? "" : "text-accent"}`} />
                                    {t(category.labelKey)}
                                    <ChevronRight aria-hidden className="ms-auto hidden size-4 shrink-0 lg:block rtl:rotate-180" />
                                </Button>
                            )
                        })}
                    </div>
                    {SERVICE_CATEGORIES.map(category => (
                        <section key={category.slug} id={category.slug} hidden={selected !== category.slug}
                            aria-labelledby={`${category.slug}-heading`}
                            className="overflow-hidden rounded-2xl border border-border-color bg-card">
                            <div className="relative isolate bg-linear-to-r from-accent/5 to-accent/15 px-4 py-5 sm:px-7 sm:py-6 rtl:bg-linear-to-l">
                                <ServiceWave />
                                <div className="relative sm:max-w-[66%]">
                                    <h2 id={`${category.slug}-heading`} className="text-lg font-semibold sm:text-xl">
                                        {t(category.labelKey)}
                                    </h2>
                                    <p className="mt-2 text-sm leading-relaxed text-text-primary/75">{t(category.heroSubtitleKey)}</p>
                                </div>
                            </div>
                            {category.details.length > 0 && (
                                <ul className="divide-y divide-border-color border-t border-border-color">
                                    {category.details.map(item => {
                                        const Icon = SERVICE_ICONS[item.slug.split("/")[1]] ?? Code2
                                        return (
                                            <li key={item.slug} className="flex items-center gap-3 px-4 transition-colors hover:bg-accent/5 sm:px-7">
                                                <Link href={item.href} className="flex grow items-center gap-3 py-4 text-sm font-semibold hover:text-accent sm:gap-4 sm:text-base">
                                                    <Icon aria-hidden className="size-5 shrink-0 text-text-secondary" />
                                                    {t(item.labelKey)}
                                                </Link>
                                                <Link href={serviceOrderHref(item.slug)}
                                                    aria-label={`${t("service_order.request_cta")} · ${t(item.labelKey)}`}
                                                    className="flex min-h-11 shrink-0 items-center gap-1 text-xs font-semibold text-accent hover:underline sm:text-sm dark:text-blue-400">
                                                    {t("service_order.request_short")}
                                                    <ArrowUpRight aria-hidden className="size-4 rtl:-scale-x-100" />
                                                </Link>
                                            </li>
                                        )
                                    })}
                                </ul>
                            )}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-color px-4 py-4 sm:px-7">
                                <Link href={category.href} className="flex min-h-11 items-center gap-1 text-sm font-semibold hover:text-accent">
                                    {t("service_order.view_category")}
                                    <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
                                </Link>
                                <Button asChild size="sm">
                                    <Link href={serviceOrderHref(category.slug)}>{t("service_order.request_category_cta")}</Link>
                                </Button>
                            </div>
                        </section>
                    ))}
                </div>
            </div>
            <NexBotAI />
        </main>
    )
}
