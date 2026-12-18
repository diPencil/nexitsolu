import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import {
    jsonError,
} from "@/lib/shared/admin-api"
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { nullableString, optionalBoolean, optionalNumber, parseBody, requiredString, z } from "@/lib/shared/validation";
import { logBusinessActivity, sessionUser } from "@/lib/activity/log-business-activity";

const planCreateSchema = z.object({
    nameEn: requiredString(200, "English name"),
    nameAr: requiredString(200, "Arabic name"),
    serviceKey: nullableString(100, "Service key"),
    suggestedAmount: optionalNumber("Suggested amount"),
    sortOrder: optionalNumber("Sort order"),
    active: optionalBoolean("Active"),
})

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const { searchParams } = new URL(req.url)
        const pagination = parsePagination(searchParams)
        if (!pagination.ok) return pagination.response
        const serviceKeyParam = searchParams.get("serviceKey")
        const { search } = pagination.params
        const where = {
            ...(serviceKeyParam ? { serviceKey: serviceKeyParam } : {}),
            ...(search
                ? { OR: [
                      { nameEn: { contains: search } },
                      { nameAr: { contains: search } },
                      { serviceKey: { contains: search } },
                  ] }
                : {}),
        }
        const [rows, total] = await Promise.all([
            prisma.subscriptionPlan.findMany({
                where,
                orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.subscriptionPlan.count({ where }),
        ])
        return listResponse(rows, total, pagination.params)
    } catch (error) {
        console.error("GET subscription plans error:", error)
        return jsonError("Internal Server Error", 500)
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(req, planCreateSchema)
        if (!parsed.ok) return parsed.response
        const body = parsed.data
        const nameEn = body.nameEn
        const nameAr = body.nameAr
        let serviceKey: string | null = body.serviceKey ?? null
        if (serviceKey) {
            const service = await prisma.subscriptionService.findUnique({
                where: { key: serviceKey },
                select: { id: true },
            })
            if (!service) {
                return jsonError("Service not found for this serviceKey", 400)
            }
        }
        let suggested: number | null = body.suggestedAmount ?? null
        if (suggested !== null && suggested < 0) {
            return jsonError("Suggested amount must be a number of 0 or more", 400)
        }
        let sortOrder = body.sortOrder ?? 0
        if (!Number.isInteger(sortOrder)) {
            return jsonError("sortOrder must be a whole number", 400)
        }
        let active = body.active ?? true

        const row = await prisma.subscriptionPlan.create({
            data: {
                nameEn,
                nameAr,
                serviceKey,
                suggestedAmount: suggested,
                sortOrder,
                active,
            },
        })
        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_PLAN_CREATE",
            summary: `Created subscription plan ${row.nameEn}`,
            resourceType: "SubscriptionPlan",
            resourceId: row.id,
            req,
        })
        return NextResponse.json(row)
    } catch (error) {
        console.error("POST subscription plan error:", error)
        return jsonError("Internal Server Error", 500)
    }
}
