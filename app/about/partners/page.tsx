import type { Metadata } from "next"
import { SITE_URL } from "@/lib/shared/site-metadata"
import PartnersClient from "./partners-client"

export const metadata: Metadata = {
    alternates: { canonical: `${SITE_URL}/about/partners` },
    title: "Our Strategic Partners | Nexit Solutions",
    description: "Learn about the global technology leaders we partner with, including Microsoft, AWS, and Google, to deliver world-class IT solutions.",
    openGraph: {
        title: "Nexit Strategic Partnerships",
        description: "Collaborating with global leaders for digital excellence.",
    },
}

export default function Page() {
    return <PartnersClient />
}
