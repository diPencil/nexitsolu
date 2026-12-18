import { NextResponse } from "next/server"
import { timingSafeEqual } from "crypto"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth/auth"
import { runMaintenance } from "@/lib/shared/maintenance"
import { rateLimitGuard } from "@/lib/shared/rate-limit"

/**
 * R3 (B2-23): scheduled maintenance trigger for an external
 * scheduler. Authorized by an ADMIN session or by
 * `Authorization: Bearer <MAINTENANCE_SECRET>` (constant-time
 * compare, fails closed when the secret is not configured).
 * Idempotent: calling it twice expires nothing twice.
 */
export const dynamic = "force-dynamic"

function secretMatches(req: Request): boolean {
    const configured = process.env.MAINTENANCE_SECRET
    if (!configured) return false
    const header = req.headers.get("authorization") ?? ""
    const presented = header.startsWith("Bearer ") ? header.slice(7) : ""
    if (!presented) return false
    const a = Buffer.from(presented)
    const b = Buffer.from(configured)
    return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(req: Request) {
    const limited = rateLimitGuard(req, "maintenance", 12, 60 * 1000)
    if (limited) return limited
    if (!secretMatches(req)) {
        const session = await getServerSession(authOptions)
        const role = (session?.user as { role?: string } | undefined)?.role
        const id = (session?.user as { id?: string } | undefined)?.id
        if (!id || role !== "ADMIN") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
        }
    }
    try {
        const result = await runMaintenance()
        return NextResponse.json({ ok: true, ...result })
    } catch (error) {
        console.error("Maintenance run error:", error)
        return NextResponse.json({ error: "Maintenance run failed" }, { status: 500 })
    }
}
