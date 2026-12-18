import type { Metadata } from "next";
import { localizedPageMetadata } from "@/lib/shared/site-metadata";

// R1 (A2-06): the page below is a client component, so its
// metadata lives on this server layout segment. Detail pages
// under this segment inherit it until they get their own.
export const metadata: Metadata = localizedPageMetadata(
    "/tools/payment-gateways",
    "tools_pages.payments.hero_title",
    "tools_pages.payments.hero_subtitle"
);

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
