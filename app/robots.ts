import { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/shared/site-metadata'

export const dynamic = 'force-static'

/**
 * R2 (A2-07): private and transactional areas are disallowed.
 * The old file disallowed only /private/, which is not a route,
 * so admin, profile, auth, cart, and checkout were crawl-allowed.
 */
export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: [
                '/admin/',
                '/api/',
                '/profile/',
                '/login/',
                '/register/',
                '/forgot-password/',
                '/reset-password/',
                '/store/cart/',
                '/store/checkout/',
            ],
        },
        sitemap: `${SITE_URL}/sitemap.xml`,
    }
}
