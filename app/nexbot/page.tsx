import type { Metadata } from "next"
import { SITE_URL } from "@/lib/shared/site-metadata"
import NexBotClient from "./NexBotClient"

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
    alternates: { canonical: `${SITE_URL}/nexbot` },
    title: "NexBot AI | Your Intelligent Assistant",
    description: "Get instant answers about Nexit services, infrastructure, and digital transformation.",
}

export default function Page() {
    return <NexBotClient />
}
