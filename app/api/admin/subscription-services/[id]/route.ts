import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import {
    hasReferences,
    jsonError,
    prismaErrorCode,
    referenceSummary,
    type ReferenceCount,
} from "@/lib/shared/admin-api"
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity"
import { requireAdmin } from "@/lib/shared/require-admin";
import { optionalBoolean, optionalNumber, parseBody, requiredString, z } from "@/lib/shared/validation";

/** Subscriptions and plans both reference a service by its key string. */
async function serviceReferences(key: string): Promise<ReferenceCount[]> {
    const [subscriptions, plans] = await Promise.all([
        prisma.subscription.count({ where: { serviceKey: key } }),
        prisma.subscriptionPlan.count({ where: { serviceKey: key } }),
    ])
    return [
        { one: "subscription", many: "subscriptions", count: subscriptions },
        { one: "subscription plan", many: "subscription plans", count: plans },
    ]
}

const servicePatchSchema = z.object({
    nameEn: requiredString(200, "English name").optional(),
    nameAr: requiredString(200, "Arabic name").optional(),
    key: requiredString(100, "Service key").optional(),
    sortOrder: optionalNumber("Sort order"),
    active: optionalBoolean("Active"),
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

        const existing = await prisma.subscriptionService.findUnique({
            where: { id },
        })
        if (!existing) return jsonError("Service not found", 404)

        const parsed = await parseBody(req, servicePatchSchema)
        if (!parsed.ok) return parsed.response
        const body = parsed.data
        const data: {
            nameEn?: string
            nameAr?: string
            sortOrder?: number
            active?: boolean
            key?: string
        } = {}
        if (body.nameEn !== undefined) data.nameEn = body.nameEn
        if (body.nameAr !== undefined) data.nameAr = body.nameAr
        if (body.sortOrder !== undefined) {
            if (!Number.isInteger(body.sortOrder)) {
                return jsonError("sortOrder must be a whole number", 400)
            }
            data.sortOrder = body.sortOrder
        }
        if (body.active !== undefined) data.active = body.active
        if (body.key !== undefined) {
            const key = body.key
                .toUpperCase()
                .replace(/[^A-Z0-9_]/g, "_")
                .replace(/^_+|_+$/g, "")
            if (!key) return jsonError("Service key cannot be blank", 400)
            if (key !== existing.key) data.key = key
        }

        if (Object.keys(data).length === 0) {
            return jsonError("No updates provided", 400)
        }

        // Phase 0 guard (B-18, C-15): renaming a referenced service key
        // orphans the subscriptions and plans that store the old key.
        if (data.key) {
            const refs = await serviceReferences(existing.key)
            if (hasReferences(refs)) {
                return jsonError(
                    `Cannot rename this service key because it is referenced by ${referenceSummary(refs)}. Deactivate this service instead (set active to false) and create a new one.`,
                    409
                )
            }
            const taken = await prisma.subscriptionService.findUnique({
                where: { key: data.key },
                select: { id: true },
            })
            if (taken) return jsonError("Service key already exists", 409)
        }

        const row = await prisma.subscriptionService.update({
            where: { id },
            data,
        })
        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_SERVICE_UPDATE",
            summary: `Updated subscription service ${row.key}`,
            resourceType: "SubscriptionService",
            resourceId: row.id,
            req,
        })
        return NextResponse.json(row)
    } catch (error) {
        const code = prismaErrorCode(error)
        if (code === "P2025") return jsonError("Service not found", 404)
        if (code === "P2002") return jsonError("Service key already exists", 409)
        console.error("PATCH subscription service error:", error)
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

        const row = await prisma.subscriptionService.findUnique({
            where: { id },
        })
        if (!row) {
            return jsonError("Service not found", 404)
        }

        // Phase 0 guard (B-18): plans referencing the key count too,
        // not only subscriptions.
        const refs = await serviceReferences(row.key)
        if (hasReferences(refs)) {
            // The SERVICE_IN_USE code is the existing dashboard
            // contract; the message names the real counts.
            return NextResponse.json(
                {
                    error: "SERVICE_IN_USE",
                    message: `Cannot delete this service because it is referenced by ${referenceSummary(refs)}. Deactivate this service instead (set active to false).`,
                },
                { status: 409 }
            )
        }

        await prisma.subscriptionService.delete({ where: { id } })

        await logBusinessActivity(sessionUser(session), {
            action: "SUBSCRIPTION_SERVICE_DELETE",
            summary: `Deleted subscription service ${row.key}`,
            resourceType: "SubscriptionService",
            resourceId: id,
            req,
        })

        return new NextResponse(null, { status: 204 })
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Service not found", 404)
        console.error("DELETE subscription service error:", error)
        return jsonError("Internal Server Error", 500)
    }
}
