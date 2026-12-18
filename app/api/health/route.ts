import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"

/**
 * R3 (B2-29): health means the database answers, not only that
 * the Node process is alive. A lightweight SELECT 1 with a short
 * timeout; the response carries status and time only, never
 * connection details or error text.
 */
export const dynamic = "force-dynamic"

export async function GET() {
    const started = Date.now()
    try {
        await Promise.race([
            prisma.$queryRaw`SELECT 1`,
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error("health timeout")), 2000)
            ),
        ])
        return NextResponse.json(
            { status: "ok", database: "ok", time: new Date().toISOString(), responseMs: Date.now() - started },
            { headers: { "Cache-Control": "no-store" } }
        )
    } catch {
        return NextResponse.json(
            { status: "degraded", database: "unavailable", time: new Date().toISOString() },
            { status: 503, headers: { "Cache-Control": "no-store" } }
        )
    }
}
