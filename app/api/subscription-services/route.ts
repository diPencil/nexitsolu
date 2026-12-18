import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { jsonError } from "@/lib/shared/admin-api"

/**
 * Public: active subscription service types for company profile labels.
 * This route never seeds (C-18): a public read must not resurrect a
 * catalog an admin deleted. Seeding happens only on the admin route.
 */
export async function GET() {
    try {
        const rows = await prisma.subscriptionService.findMany({
            where: { active: true },
            orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
            select: { key: true, nameEn: true, nameAr: true },
        })
        return NextResponse.json(rows)
    } catch (error) {
        console.error("GET public subscription services error:", error)
        return jsonError("Internal Server Error", 500)
    }
}
