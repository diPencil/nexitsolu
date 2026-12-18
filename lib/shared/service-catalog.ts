/**
 * Single source of truth for orderable services (2026-12-18 service
 * ordering task). Every public service page, the /services index,
 * the quotation request form, and the quotation request API read
 * from this catalog, so a service slug always means the same page,
 * the same localized label, and the same stored lead text.
 *
 * Slugs are URL segments: a category slug is "digital", a detail
 * slug is "digital/graphic-design". The detail segment matches the
 * real route folder under app/services, including the underscore
 * folders that already exist (field_support, business_intelligence,
 * managed_it, cloud_transformation).
 */

export interface ServiceDetail {
    /** Detail slug, for example "digital/graphic-design". */
    slug: string
    /** Public page for this service. */
    href: string
    /** Locale key for the localized label. */
    labelKey: string
    /** English label used in stored leads and admin text. */
    enLabel: string
}

export interface ServiceCategory {
    /** Category slug, for example "digital". */
    slug: string
    /** Public category page. */
    href: string
    /** Locale key for the short category name. */
    labelKey: string
    /** English category name used in stored leads and admin text. */
    enLabel: string
    /** Locale key for the category hero title. */
    heroTitleKey: string
    /** Locale key for the category hero subtitle. */
    heroSubtitleKey: string
    details: ServiceDetail[]
}

function detail(
    category: string,
    segment: string,
    labelKey: string,
    enLabel: string
): ServiceDetail {
    return {
        slug: `${category}/${segment}`,
        href: `/services/${category}/${segment}`,
        labelKey,
        enLabel,
    }
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
    {
        slug: "digital",
        href: "/services/digital",
        labelKey: "service_order.categories.digital",
        enLabel: "Digital Services",
        heroTitleKey: "services_pages.digital.hero_title",
        heroSubtitleKey: "services_pages.digital.hero_subtitle",
        details: [
            detail("digital", "graphic-design", "services_pages.digital.graphic_design", "Graphic Design & Visual Identity"),
            detail("digital", "social-media", "services_pages.digital.social_media", "Social Media Management"),
            detail("digital", "ux-ui", "services_pages.digital.ux_ui", "UX-UI Design Pilot"),
            detail("digital", "design", "services_pages.digital.design_details.hero_title", "UI/UX Design"),
            detail("digital", "video", "services_pages.digital.video", "Professional Video Production"),
            detail("digital", "motion", "services_pages.digital.motion", "3D Motion Graphics & Animation"),
            detail("digital", "marketing", "services_pages.digital.marketing", "Digital Marketing Strategy"),
        ],
    },
    {
        slug: "hardware",
        href: "/services/hardware",
        labelKey: "service_order.categories.hardware",
        enLabel: "Hardware Solutions",
        heroTitleKey: "services_pages.hardware.hero_title",
        heroSubtitleKey: "services_pages.hardware.hero_subtitle",
        details: [
            detail("hardware", "servers", "services_pages.hardware.servers", "Server & Workstation Preparation"),
            detail("hardware", "networks", "services_pages.hardware.networks", "Network & Cabling Equipment"),
            detail("hardware", "maintenance", "services_pages.hardware.maintenance", "Maintenance & Tech Support Contracts"),
            detail("hardware", "cctv", "services_pages.hardware.cctv", "CCTV & Security Systems"),
            detail("hardware", "field_support", "services_pages.hardware.field_support", "Field Technical Support"),
            detail("hardware", "workstations", "services_pages.hardware.workstations", "Workstations & Laptops"),
        ],
    },
    {
        slug: "hosting-vps",
        href: "/services/hosting-vps",
        labelKey: "service_order.categories.hosting_vps",
        enLabel: "Hosting and VPS",
        heroTitleKey: "services_pages.hosting.hero_title",
        heroSubtitleKey: "services_pages.hosting.hero_subtitle",
        details: [
            detail("hosting-vps", "buying", "services_pages.hosting.buying", "Domain & Hosting Purchase"),
            detail("hosting-vps", "vps", "services_pages.hosting.vps", "Virtual Private Servers (VPS)"),
            detail("hosting-vps", "cloud", "services_pages.hosting.cloud", "Cloud Hosting Solutions"),
            detail("hosting-vps", "email", "services_pages.hosting.email", "Business Official Emails"),
            detail("hosting-vps", "migration", "services_pages.hosting.migration", "Website & Email Migration"),
            detail("hosting-vps", "dedicated", "services_pages.hosting.dedicated", "Dedicated Server Hosting"),
        ],
    },
    {
        slug: "it-accelerators",
        href: "/services/it-accelerators",
        labelKey: "service_order.categories.it_accelerators",
        enLabel: "IT Accelerators",
        heroTitleKey: "services_pages.accelerators.hero_title",
        heroSubtitleKey: "services_pages.accelerators.hero_subtitle",
        details: [
            detail("it-accelerators", "automation", "services_pages.accelerators.automation", "Process Automation and AI"),
            detail("it-accelerators", "analytics", "services_pages.accelerators.analytics", "Data Analytics"),
            detail("it-accelerators", "business_intelligence", "services_pages.accelerators.bi", "Business Intelligence"),
            detail("it-accelerators", "consulting", "services_pages.accelerators.consulting", "IT Consulting Services"),
            detail("it-accelerators", "managed_it", "services_pages.accelerators.managed_it", "Managed IT Operations"),
            detail("it-accelerators", "cloud_transformation", "services_pages.accelerators.cloud_transformation", "Cloud Transformation"),
        ],
    },
    {
        slug: "software",
        href: "/services/software",
        labelKey: "service_order.categories.software",
        enLabel: "Software Development",
        heroTitleKey: "services_pages.software.hero_title",
        heroSubtitleKey: "services_pages.software.hero_subtitle",
        details: [
            detail("software", "erp", "services_pages.software.erp", "Enterprise Resource Planning (ERP Systems)"),
            detail("software", "crm", "services_pages.software.crm", "Customer Relationship Management (CRM) & Loyalty"),
            detail("software", "automation", "services_pages.software.automation", "Business Process Automation (BPA)"),
            detail("software", "custom", "services_pages.software.custom", "Custom Application & Platform Development"),
            detail("software", "hrm", "services_pages.software.hrm", "Human Resource Management (HRM)"),
            detail("software", "bms", "services_pages.software.bms", "Business Management System (BMS)"),
        ],
    },
    {
        slug: "managed-it",
        href: "/services/managed-it",
        labelKey: "service_order.categories.managed_it",
        enLabel: "Managed IT",
        heroTitleKey: "service_order.categories.managed_it",
        heroSubtitleKey: "services_pages.managed_it.hero_subtitle",
        details: [],
    },
]

export interface ResolvedService {
    slug: string
    href: string
    labelKey: string
    enLabel: string
    category: ServiceCategory
    isCategory: boolean
}

/** Resolve a category or detail slug, or null when it is unknown. */
export function findService(slug: string | null | undefined): ResolvedService | null {
    if (!slug) return null
    const normalized = slug.trim().toLowerCase().replace(/^\/+|\/+$/g, "")
    for (const category of SERVICE_CATEGORIES) {
        if (category.slug === normalized) {
            return {
                slug: category.slug,
                href: category.href,
                labelKey: category.labelKey,
                enLabel: category.enLabel,
                category,
                isCategory: true,
            }
        }
        for (const item of category.details) {
            if (item.slug === normalized) {
                return { ...item, category, isCategory: false }
            }
        }
    }
    return null
}

/** Order link for a service slug, optionally with a hosting plan. */
export function serviceOrderHref(slug: string, plan?: string): string {
    const params = new URLSearchParams({ service: slug })
    if (plan) params.set("plan", plan)
    return `/quotation/request?${params.toString()}`
}
