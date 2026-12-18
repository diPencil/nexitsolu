import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const nextConfig = {
  output: 'standalone',
  // R3 (B2-22): MariaDB is the only database. No LibSQL/SQLite
  // externals, and the standalone output no longer traces the
  // Prisma CLI and engines for a runtime db push that must never
  // happen; schema changes are owner-approved migrations only.
  serverExternalPackages: [
    '@prisma/client',
    '@prisma/adapter-mariadb',
  ],
  outputFileTracingIncludes: {
    '/**': ['./prisma/schema.prisma'],
  },
  // R2 (B2-21): ignoreBuildErrors stays for now because the tree
  // has 3 recorded baseline type errors and removing it would
  // break the production build. The gate that runs today is
  // `npm run typecheck` against that baseline; remove this flag
  // in the same change that fixes the 3 baseline errors.
  typescript: {
    ignoreBuildErrors: true,
  },
  // R2 (A2-20): image optimization on. Product images are
  // admin-entered URLs, so remote patterns allow http and https
  // hosts; local public assets are resized and reformatted.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
  },
  // R2 (B2-19): security headers on every route. The CSP is a
  // permissive baseline that matches what the app actually loads
  // (inline Next scripts and styles, Google Fonts, Pusher
  // websockets, Vercel Analytics, admin-entered product images);
  // tighten it when inline scripts are removed. HSTS assumes
  // production is served over HTTPS.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "img-src 'self' data: blob: https: http:",
              "media-src 'self' blob:",
              "connect-src 'self' https: wss:",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
            ].join('; '),
          },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000',
          },
        ],
      },
    ];
  },
  trailingSlash: true,
  experimental: {
    // Performance: only compile imported icons/animation
    // members instead of whole barrels in dev and build.
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
  webpack: (config) => {
    config.resolve.alias['@'] = __dirname;
    return config;
  },
}

export default nextConfig
