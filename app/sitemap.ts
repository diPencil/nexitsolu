import { MetadataRoute } from 'next'
import { SERVICE_CATEGORIES } from '@/lib/shared/service-catalog'
import { SITE_URL } from '@/lib/shared/site-metadata'
import { CASE_STUDIES_DATA } from './resources/case-studies/case-studies-data'
import { ARTICLES_CONTENT } from './resources/tech-insights/articles-data'

export const dynamic = 'force-static'

/**
 * R2 (A2-07): the sitemap covers every public detail page, not
 * just section indexes. Case-study and article entries carry
 * their real content dates; static routes carry no lastModified
 * instead of a fresh "today" on every crawl. URLs use the
 * trailing-slash form the site actually serves. Store product
 * pages are database-driven and stay out until they can be
 * listed from the catalogue without a build-time database read.
 */
function contentDate(value: string): Date | undefined {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

export default function sitemap(): MetadataRoute.Sitemap {
    const staticRoutes = [
        '',
        '/about/nexit-land',
        '/about/partners',
        '/about/team',
        '/about/tech-support',
        '/contact',
        '/privacy',
        '/resources/advanced-infrastructure',
        '/resources/case-studies',
        '/resources/industries-solutions',
        '/resources/it-infrastructure',
        '/resources/it-infrastructure/cabling',
        '/resources/it-infrastructure/networks',
        '/resources/it-infrastructure/servers',
        '/resources/it-infrastructure/storage',
        '/resources/tech-insights',
        '/services',
        ...SERVICE_CATEGORIES.flatMap((category) => [
            category.href,
            ...category.details.map((item) => item.href),
        ]),
        '/quotation/request',
        '/store',
        '/terms',
        '/tools/api-integrations',
        '/tools/cms-plugins',
        '/tools/payment-gateways',
    ].map((route) => ({
        url: route === '' ? `${SITE_URL}/` : `${SITE_URL}${route}/`,
        changeFrequency: 'weekly' as const,
        priority: route === '' ? 1 : 0.8,
    }))

    const caseStudies = Object.values(CASE_STUDIES_DATA).map((item) => ({
        url: `${SITE_URL}/resources/case-studies/${item.slug}/`,
        lastModified: contentDate(item.date),
        changeFrequency: 'monthly' as const,
        priority: 0.6,
    }))

    const articles = Object.values(ARTICLES_CONTENT).map((item) => ({
        url: `${SITE_URL}/resources/tech-insights/${item.slug}/`,
        lastModified: contentDate(item.date),
        changeFrequency: 'monthly' as const,
        priority: 0.6,
    }))

    return [...staticRoutes, ...caseStudies, ...articles]
}
