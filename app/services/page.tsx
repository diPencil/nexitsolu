import type { Metadata } from "next"
import ServicesClient from "./services-client"

export const metadata: Metadata = {
    title: "Services | NexIT Solutions",
    description:
        "Browse NexIT digital, hardware, hosting and VPS, IT accelerator, software, and managed IT services, and send an order request for a quotation.",
}

export default function Page() {
    return <ServicesClient />
}
