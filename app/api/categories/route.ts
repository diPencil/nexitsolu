import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

/** Public list of store categories (same data as admin Categories UI). */
export async function GET(req: Request) {
    try {
        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        const [categories, total] = await Promise.all([
            prisma.category.findMany({
                orderBy: { createdAt: "asc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.category.count(),
        ]);
        return listResponse(categories, total, pagination.params);
    } catch (error: unknown) {
        console.error("Fetch categories error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
