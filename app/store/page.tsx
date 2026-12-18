import type { Metadata } from "next";
import { localizedPageMetadata } from "@/lib/shared/site-metadata";
import StoreClient from "./store-client";

// R1 (A2-06): store metadata from the existing bilingual hero
// copy. Cart, checkout, and product pages do not inherit it.
export const metadata: Metadata = localizedPageMetadata(
    "/store",
    "store.hero_title",
    "store.hero_desc"
);

export default function Page() {
    return <StoreClient />;
}
