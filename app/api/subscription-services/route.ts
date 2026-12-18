import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { jsonError } from "@/lib/shared/admin-api"
import { listResponse, parsePagination } from "@/lib/shared/pagination";

/**
 * Public: active subscription service types for company profile labels.
 * This route never seeds (C-18): a public read must not resurrect a
 * catalog an admin deleted. Seeding happens only on the admin route.
 */
export async function GET(req: Request) {
    try {
        const pagination = parsePagination(new URL(req.url).searchParams)
        if (!pagination.ok) return pagination.response
        const where = { active: true }
        const [rows, total] = await Promise.all([
            prisma.subscriptionService.findMany({
                where,
                orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
                select: { key: true, nameEn: true, nameAr: true },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.subscriptionService.count({ where }),
        ])
        return listResponse(rows, total, pagination.params)
    } catch (error) {
        console.error("GET public subscription services error:", error)
        return jsonError("Internal Server Error", 500)
    }
}
