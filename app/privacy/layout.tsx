import type { Metadata } from "next";
import { bilingualPageMetadata } from "@/lib/shared/site-metadata";

// R1 (A2-06): copy is the page hero text itself, English and
// Arabic, so metadata cannot claim more than the page does.
export const metadata: Metadata = bilingualPageMetadata(
    "/privacy",
    "Privacy Protocol",
    "سياسة الخصوصية",
    "We establish high-fidelity data protection layers to secure your institutional legacy.",
    "نلتزم بحماية خصوصيتك وأمان بياناتك في كل وقت."
);

export default function Layout({ children }: { children: React.ReactNode }) {
    return children;
}
