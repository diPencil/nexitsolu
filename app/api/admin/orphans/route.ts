import { NextResponse } from "next/server"
import { requireAdmin } from "@/lib/shared/require-admin"
import { orphanReport } from "@/lib/shared/orphan-report"

/**
 * R3 (C2-10): read-only orphan and retention report for admins.
 * Counts and bounded samples only; nothing is deleted or
 * repaired here. See lib/shared/orphan-report.ts.
 */
export const dynamic = "force-dynamic"

export async function GET() {
    const auth = await requireAdmin()
    if (!auth.ok) return auth.response
    try {
        return NextResponse.json(await orphanReport())
    } catch (error) {
        console.error("Orphan report error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
