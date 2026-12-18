import type React from "react"
import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono, Rubik } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { LenisProvider } from "@/components/providers/lenis-provider"
import "./globals.css"

import { LanguageProvider } from "@/lib/i18n/i18n-context"
import { Providers } from "@/components/providers/providers"
import { Navbar } from "@/components/layout/navbar"
import { SkipLink } from "@/components/layout/skip-link"
import { Topbar } from "@/components/layout/topbar"
import { Footer } from "@/components/layout/footer"
import { ScrollToTop } from "@/components/feedback/scroll-to-top"
import { SITE_URL } from "@/lib/shared/site-metadata"

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" })
const rubik = Rubik({ subsets: ["arabic", "latin"], variable: "--font-rubik", display: "swap" })

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fa" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1117" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
}

export const metadata: Metadata = {
  title: {
    default: "NexIT Solutions | Innovative Software & System Integration",
    template: "%s | NexIT Solutions",
  },
  description: "NexIT Solutions provides professional software development, system integration, cybersecurity, and managed cloud services for businesses looking for digital transformation.",
  keywords: ["NexIT", "NexIT Solutions", "Software Development", "System Integration", "Cybersecurity", "Cloud Services", "IT Infrastructure", "Managed IT", "Digital Transformation", "نيكسيت", "برمجيات", "حلول ذكية", "خدمات سحابية"],
  authors: [{ name: "NexIT Engineering Team" }],
  creator: "NexIT Solutions",
  publisher: "NexIT Solutions",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "NexIT Solutions | Innovative Software & System Integration",
    description: "NexIT Solutions provides professional software development, system integration, cybersecurity, and managed cloud services.",
    url: SITE_URL,
    siteName: "NexIT Solutions",
    images: [
      {
        // R2 (A2-08): existing brand asset; /og-image.png never
        // existed in public/ and 404ed in every social share.
        url: "/The-Nexit-Story.jpg",
        alt: "NexIT Solutions - Digital Transformation Powerhouse",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "NexIT Solutions | Innovative Software & System Integration",
    description: "NexIT Solutions provides professional software development, system integration, cybersecurity, and managed cloud services.",
    images: ["/The-Nexit-Story.jpg"],
    creator: "@nexit_solutions",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    other: [
      {
        rel: "mask-icon",
        url: "/icon.svg",
        color: "#0066FF",
      },
    ],
  },
  manifest: "/manifest.json",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable} ${rubik.variable}`} suppressHydrationWarning>
      <head>
        {/* R2 (A2-12): set lang and dir before first paint from
            the persisted choice, so Arabic users no longer see an
            English LTR flash and layout flip on every load. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var m=document.cookie.match(/(?:^|; )nexit-lang=(en|ar)/);var l=m?m[1]:localStorage.getItem('nexit-lang');if(l!=='ar'&&l!=='en'){l=(navigator.language||'').split('-')[0]==='ar'?'ar':'en';}document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';}catch(e){}})();",
          }}
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <LanguageProvider>
          <Providers>
            <LenisProvider>
              <div className="flex flex-col min-h-screen">
                <SkipLink />
                <div className="site-header">
                  <Topbar />
                  <Navbar />
                </div>
                <div id="main-content" tabIndex={-1} className="grow outline-none">{children}</div>
                <Footer />
                <ScrollToTop />
              </div>
            </LenisProvider>
          </Providers>
        </LanguageProvider>
        <Analytics />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              "name": "NexIT Solutions",
              "url": SITE_URL,
              "logo": `${SITE_URL}/nexitlogo.png`,
              "description": "Innovative software systems and digital transformation solutions provider."
            }),
          }}
        />
      </body>
    </html>
  )
}
