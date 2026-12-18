import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

// Performance: categories change rarely. A 60s in-memory cache
// plus HTTP cache headers keep the home/store tab strips off
// the database on every page view; admin edits appear within
// a minute at most.
type CategoryRow = {
    id: string;
    name: string;
    nameEn: string;
    nameAr: string;
    createdAt: Date;
};
let cache: { at: number; rows: CategoryRow[] } | null = null;
const TTL_MS = 60_000;

/** Public list of store categories (same data as admin Categories UI). */
export async function GET(req: Request) {
    try {
        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        if (!cache || Date.now() - cache.at > TTL_MS) {
            const rows = await prisma.category.findMany({
                select: {
                    id: true, name: true, nameEn: true, nameAr: true,
                    createdAt: true,
                },
                orderBy: { createdAt: "asc" },
            });
            cache = { at: Date.now(), rows };
        }
        const total = cache.rows.length;
        const page = cache.rows.slice(
            pagination.params.skip,
            pagination.params.skip + pagination.params.take
        );
        return listResponse(page, total, pagination.params, undefined, {
            "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
        });
    } catch (error: unknown) {
        console.error("Fetch categories error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
