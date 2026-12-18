import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import {
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api"
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity"
import { requireAdmin } from "@/lib/shared/require-admin";
import { nullableString, optionalBoolean, optionalNumber, parseBody, requiredString, z } from "@/lib/shared/validation";

type PlanRow = {
    nameEn: string
    nameAr: string
    serviceKey: string | null
}

/**
 * Subscriptions reference a plan by planName plus serviceKey strings
 * (B-18), so this count is the in-use check for delete and rename.
 */
async function planSubscriptionCount(row: PlanRow): Promise<number> {
    return prisma.subscription.count({
        where:
            row.serviceKey != null && row.serviceKey !== ""
                ? {
                      AND: [
                          {
                              OR: [
                                  { planName: row.nameEn },
                                  { planName: row.nameAr },
                              ],
                          },
                          { serviceKey: row.serviceKey },
                      ],
                  }
                : {
                      OR: [
                          { planName: row.nameEn },
                          { planName: row.nameAr },
                      ],
                  },
    })
}

const planPatchSchema = z.object({
    nameEn: requiredString(200, "English name").optional(),
    nameAr: requiredString(200, "Arabic name").optional(),
    serviceKey: nullableString(100, "Service key"),
    sortOrder: optionalNumber("Sort order"),
    active: optionalBoolean("Active"),
    suggestedAmount: z
        .union([z.number(), z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined) return undefined
            if (value === null || (typeof value === "string" && value.trim() === "")) return null
            const parsed = typeof value === "number" ? value : Number(value)
            if (!Number.isFinite(parsed)) {
                ctx.addIssue({ code: "custom", message: "Suggested amount must be a number" })
                return z.NEVER
            }
            return parsed
        }),
})

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const { id } = await params
        if (!id) return jsonError("Missing id", 400)

        const existing = await prisma.subscriptionPlan.findUnique({
            where: { id },
        })
        if (!existing) return jsonError("Plan not found", 404)

        const parsed = await parseBody(req, planPatchSchema)
        if (!parsed.ok) return parsed.response
        const body = parsed.data
        const data: {
            nameEn?: string
            nameAr?: string
            serviceKey?: string | null
            sortOrder?: number
            active?: boolean
            suggestedAmount?: number | null
        } = {}
        if (body.nameEn !== undefined) data.nameEn = body.nameEn
        if (body.nameAr !== undefined) data.nameAr = body.nameAr
        if (body.serviceKey !== undefined) data.serviceKey = body.serviceKey
        if (body.sortOrder !== undefined) {
            if (!Number.isInteger(body.sortOrder)) {
                return jsonError("sortOrder must be a whole number", 400)
            }
            data.sortOrder = body.sortOrder
        }
        if (body.active !== undefined) data.active = body.active
        if (body.suggestedAmount !== undefined) {
            if (body.suggestedAmount !== null && body.suggestedAmount < 0) {
                return jsonError("Suggested amount must be a number of 0 or more", 400)
            }
            data.suggestedAmount = body.suggestedAmount
        }

        if (Object.keys(data).length === 0) {
            return jsonError("No updates provided", 400)
        }

        // A new serviceKey must name a real service (B-18).
        if (data.serviceKey) {
            const service = await prisma.subscriptionService.findUnique({
                where: { key: data.serviceKey },
                select: { id: true },
            })
            if (!service) {
                return jsonError("Service not found for this serviceKey", 400)
            }
        }

        // Phase 0 guard (B-18): renaming a plan, or moving it to another
        // service, orphans subscriptions that store the old name and key.
        const identityChanges =
            (data.nameEn !== undefined && data.nameEn !== existing.nameEn) ||
            (data.nameAr !== undefined && data.nameAr !== existing.nameAr) ||
            ("serviceKey" in data && data.serviceKey !== existing.serviceKey)
        if (identityChanges) {
            const inUse = await planSubscriptionCount(existing)
            if (inUse > 0) {
                return jsonError(
                    `Cannot rename this plan or change its service because it is referenced by ${inUse} ${inUse === 1 ? "subscription" : "subscriptions"}. Deactivate this plan instead (set active to false) and create a new one.`,
                    409
                )
            }
        }

        const row = await prisma.subscriptionPlan.update({
            where: { id },
            data,
        })
        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_PLAN_UPDATE",
            summary: `Updated subscription plan ${row.nameEn}`,
            resourceType: "SubscriptionPlan",
            resourceId: row.id,
            req,
        })
        return NextResponse.json(row)
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Plan not found", 404)
        console.error("PATCH subscription plan error:", error)
        return jsonError("Internal Server Error", 500)
    }
}

export async function DELETE(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const { id } = await params
        if (!id) return jsonError("Missing id", 400)

        const row = await prisma.subscriptionPlan.findUnique({
            where: { id },
        })
        if (!row) {
            return jsonError("Plan not found", 404)
        }

        const inUse = await planSubscriptionCount(row)
        if (inUse > 0) {
            // The PLAN_IN_USE code is the existing dashboard contract;
            // the message now names the real count and the alternative.
            return NextResponse.json(
                {
                    error: "PLAN_IN_USE",
                    message: `Cannot delete this plan because it is referenced by ${inUse} ${inUse === 1 ? "subscription" : "subscriptions"}. Deactivate this plan instead (set active to false).`,
                },
                { status: 409 }
            )
        }

        await prisma.subscriptionPlan.delete({ where: { id } })

        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_PLAN_DELETE",
            summary: `Deleted subscription plan ${row.nameEn}`,
            resourceType: "SubscriptionPlan",
            resourceId: id,
            req,
        })

        return new NextResponse(null, { status: 204 })
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Plan not found", 404)
        console.error("DELETE subscription plan error:", error)
        return jsonError("Internal Server Error", 500)
    }
}
