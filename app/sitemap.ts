import { MetadataRoute } from 'next'
import { SERVICE_CATEGORIES } from '@/lib/shared/service-catalog'

export const dynamic = 'force-static'


export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = 'https://nexit-solutions.com'

    const routes = [
        '',
        '/about/nexit-land',
        '/about/partners',
        '/about/team',
        '/about/tech-support',
        '/contact',
        '/privacy',
        '/resources/it-infrastructure',
        '/resources/case-studies',
        '/resources/industries-solutions',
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
        url: `${baseUrl}${route}`,
        lastModified: new Date(),
        changeFrequency: 'weekly' as const,
        priority: route === '' ? 1 : 0.8,
    }))

    return routes
}
