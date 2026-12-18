import type { Metadata } from "next"
import { SITE_URL } from "@/lib/shared/site-metadata"
import SoftwareClient from "./software-client"

export const metadata: Metadata = {
    alternates: { canonical: `${SITE_URL}/services/software` },
    title: "Professional Software Development Services",
    description: "NexIT Solutions offers custom software development, including ERP, CRM, and automation systems tailored to your business needs.",
    openGraph: {
        title: "Software Development Solutions | NexIT",
        description: "Scale your business with our custom-built software solutions.",
        images: [{ url: "/services/software/Custom-Development.jpg" }], // R2 (A2-08): existing asset, software-og.png never existed
    },
}

export default function Page() {
    return <SoftwareClient />
}
