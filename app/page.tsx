import type { Metadata } from "next"
import HomeClient from "./home-client"
import { SITE_URL } from "@/lib/shared/site-metadata"

export const metadata: Metadata = {
  title: "NexIT Solutions | Innovative Software & System Integration",
  description: "NexIT Solutions provides professional software development, system integration, cybersecurity, and managed cloud services. Discover our cutting-edge solutions for your digital growth.",
  alternates: {
    canonical: SITE_URL,
    languages: {
      "en-US": SITE_URL,
      "ar-EG": SITE_URL,
    },
  },
  openGraph: {
    title: "NexIT Solutions - Transforming Businesses Digitally",
    description: "Empowering industries with smart software, robust infrastructure, and premium IT services.",
    images: [
      {
        url: "/The-Nexit-Story.jpg",
        width: 1200,
        height: 630,
        alt: "NexIT Solutions Home",
      },
    ],
  },
}

export default function Page() {
  return <HomeClient />
}
