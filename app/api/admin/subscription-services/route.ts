import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { ensureSubscriptionServicesSeeded } from "@/lib/subscriptions/subscription-services-seed"
import { subscriptionServiceKeyFromName } from "@/lib/subscriptions/subscription-service-key"
import { STATIC_SUBSCRIPTION_SERVICE_OPTIONS } from "@/lib/subscriptions/subscription-services"
import {
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api"
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity"
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { optionalBoolean, optionalNumber, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";

const serviceCreateSchema = z.object({
    seed: z.boolean().optional(),
    nameEn: optionalString(200, "English name"),
    nameAr: optionalString(200, "Arabic name"),
    key: optionalString(100, "Service key"),
    sortOrder: optionalNumber("Sort order"),
    active: optionalBoolean("Active"),
})

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        // Admin-only seed-on-read (C-18): defaults are inserted only
        // when the table is empty, and the created count is reported
        // in the X-Seed-Created header and the activity log, never
        // silently. The public route does not seed.
        const before = await prisma.subscriptionService.count()
        await ensureSubscriptionServicesSeeded()
        const created =
            (await prisma.subscriptionService.count()) - before
        const { searchParams } = new URL(req.url)
        const pagination = parsePagination(searchParams)
        if (!pagination.ok) return pagination.response
        const { search } = pagination.params
        const where = search
            ? { OR: [
                  { key: { contains: search } },
                  { nameEn: { contains: search } },
                  { nameAr: { contains: search } },
              ] }
            : {}
        const [rows, total] = await Promise.all([
            prisma.subscriptionService.findMany({
                where,
                orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.subscriptionService.count({ where }),
        ])
        if (!pagination.params.paginated) {
            return NextResponse.json(rows, {
                headers: { "X-Seed-Created": String(created) },
            })
        }
        const response = listResponse(rows, total, pagination.params)
        response.headers.set("X-Seed-Created", String(created))
        return response
    } catch (error) {
        console.error("GET subscription services error:", error)
        return jsonError("Internal Server Error", 500)
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(req, serviceCreateSchema)
        if (!parsed.ok) return parsed.response
        const body = parsed.data

        const nameEn = body.nameEn
        const nameAr = body.nameAr
        if (!nameEn || !nameAr) {
            return jsonError("nameEn and nameAr are required", 400)
        }
        let sortOrder = body.sortOrder ?? 0
        if (!Number.isInteger(sortOrder)) {
            return jsonError("sortOrder must be a whole number", 400)
        }
        let active = body.active ?? true
        const rawKey = body.key ?? null
        let key = rawKey
            ? rawKey
                  .toUpperCase()
                  .replace(/[^A-Z0-9_]/g, "_")
                  .replace(/^_+|_+$/g, "")
            : ""
        if (!key) key = subscriptionServiceKeyFromName(nameEn)
        let candidate = key
        let n = 0
        while (await prisma.subscriptionService.findUnique({ where: { key: candidate } })) {
            n += 1
            candidate = `${key}_${n}`
        }
        const row = await prisma.subscriptionService.create({
            data: {
                key: candidate,
                nameEn,
                nameAr,
                sortOrder,
                active,
            },
        })
        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_SERVICE_CREATE",
            summary: `Created subscription service ${row.key}`,
            resourceType: "SubscriptionService",
            resourceId: row.id,
            req,
        })
        return NextResponse.json(row)
    } catch (error) {
        if (prismaErrorCode(error) === "P2002") {
            return jsonError("Service key already exists", 409)
        }
        console.error("POST subscription service error:", error)
        return jsonError("Internal Server Error", 500)
    }
}
