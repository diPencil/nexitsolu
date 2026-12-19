import { NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import {
    cleanString,
    hasReferences,
    isRecord,
    jsonError,
    parseStoredStringArray,
    prismaErrorCode,
    readJsonValue,
    referenceConflict,
    type ReferenceCount,
} from "@/lib/shared/admin-api"
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity"
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { optionalBoolean, optionalNumber, parseValue, requiredString, z } from "@/lib/shared/validation";

type ZoneInput = {
    name: string
    nameAr: string
    nameEn: string
    price: number
    isActive: boolean
}

const zoneSchema = z.object({
    name: requiredString(200, "Zone name"),
    nameAr: requiredString(200, "Arabic name"),
    nameEn: requiredString(200, "English name"),
    price: optionalNumber("Shipping price"),
    isActive: optionalBoolean("isActive"),
})

function parseZoneInput(value: unknown): ZoneInput | { error: string } {
    const parsed = parseValue(value, zoneSchema)
    if (!parsed.ok) {
        return { error: "name, nameAr, nameEn, and a shipping price of 0 or more are required" }
    }
    const price = parsed.data.price
    if (price === undefined || price < 0) {
        return { error: "Shipping price must be a number of 0 or more" }
    }
    return {
        name: parsed.data.name,
        nameAr: parsed.data.nameAr,
        nameEn: parsed.data.nameEn,
        price,
        isActive: parsed.data.isActive ?? true,
    }
}

/**
 * References to a zone name (C-15): orders store the zone name in
 * shippingCity and products store zone names in the shippingZones
 * string. The stored product list is parsed safely, so one malformed
 * legacy value cannot crash the guard (C-17).
 */
async function zoneReferences(name: string): Promise<ReferenceCount[]> {
    const [orders, candidateProducts] = await Promise.all([
        prisma.order.count({ where: { shippingCity: name } }),
        // No contains prefilter: it is a LIKE and production
        // rejects it with MySQL error 1267 when connection and
        // column collations differ. The stored list is parsed and
        // matched exactly below, which was always the real test.
        prisma.product.findMany({
            where: { shippingZones: { not: null } },
            select: { shippingZones: true },
        }),
    ])
    const products = candidateProducts.filter((product) =>
        parseStoredStringArray(product.shippingZones).includes(name)
    ).length
    return [
        { one: "order", many: "orders", count: orders },
        { one: "product", many: "products", count: products },
    ]
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url)
        const pagination = parsePagination(searchParams)
        if (!pagination.ok) return pagination.response
        const { search } = pagination.params
        // R2 (B2-19): this read is public for checkout, so anyone
        // who is not an admin sees active zones only. Admins keep
        // the full list, including inactive zones they manage.
        const auth = await requireAdmin()
        const isAdmin = auth.ok
        const where = {
            ...(isAdmin ? {} : { isActive: true }),
            ...(search
                ? { OR: [
                      { name: { contains: search } },
                      { nameAr: { contains: search } },
                      { nameEn: { contains: search } },
                  ] }
                : {}),
        }
        const [zones, total] = await Promise.all([
            prisma.shippingZone.findMany({
                where,
                orderBy: { nameEn: "asc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.shippingZone.count({ where }),
        ])
        return listResponse(zones, total, pagination.params)
    } catch (error) {
        console.error("GET shipping zones error:", error)
        return jsonError("Internal Server Error", 500)
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await readJsonValue(req)
        if (!parsed.ok) return parsed.response

        // Seed-style bulk create: an array, or { items: [...] } /
        // { zones: [...] } / { seed: [...] }. Admin only, returns real
        // created and skipped counts; existing zones are skipped,
        // never silently resurrected or overwritten.
        const bulkItems = Array.isArray(parsed.value)
            ? parsed.value
            : isRecord(parsed.value) &&
                (Array.isArray(parsed.value.items) ||
                    Array.isArray(parsed.value.zones) ||
                    Array.isArray(parsed.value.seed))
              ? ((parsed.value.items ?? parsed.value.zones ?? parsed.value.seed) as unknown[])
              : null

        if (bulkItems) {
            let created = 0
            let skipped = 0
            const errors: string[] = []
            for (const item of bulkItems) {
                const input = parseZoneInput(item)
                if ("error" in input) {
                    skipped += 1
                    errors.push(input.error)
                    continue
                }
                const existing = await prisma.shippingZone.findUnique({
                    where: { name: input.name },
                    select: { id: true },
                })
                if (existing) {
                    skipped += 1
                    continue
                }
                try {
                    await prisma.shippingZone.create({ data: input })
                    created += 1
                } catch (error) {
                    if (prismaErrorCode(error) === "P2002") {
                        skipped += 1
                    } else {
                        throw error
                    }
                }
            }
            await logBusinessActivity(sessionUser(session), {
                action: "SHIPPING_SEED",
                summary: `Shipping zone seed: ${created} created, ${skipped} skipped`,
                resourceType: "ShippingZone",
                req,
            })
            return NextResponse.json({ created, skipped, errors })
        }

        const input = parseZoneInput(parsed.value)
        if ("error" in input) return jsonError(input.error, 400)
        const existing = await prisma.shippingZone.findUnique({
            where: { name: input.name },
            select: { id: true },
        })
        if (existing) {
            return jsonError("Shipping zone already exists", 409)
        }
        const zone = await prisma.shippingZone.create({ data: input })
        await logBusinessActivity(sessionUser(session), {
            action: "SHIPPING_CREATE",
            summary: `Created shipping zone ${zone.name}, ${zone.price} EGP`,
            resourceType: "ShippingZone",
            resourceId: zone.id,
            req,
        })
        return NextResponse.json(zone)
    } catch (error) {
        if (prismaErrorCode(error) === "P2002") {
            return jsonError("Shipping zone already exists", 409)
        }
        console.error("POST shipping zone error:", error)
        return jsonError("Internal Server Error", 500)
    }
}

export async function PUT(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await readJsonValue(req)
        if (!parsed.ok) return parsed.response
        if (!isRecord(parsed.value)) {
            return jsonError("Request body must be a JSON object", 400)
        }
        const body = parsed.value
        const id = cleanString(body.id)
        if (!id) return jsonError("Missing id", 400)

        const existing = await prisma.shippingZone.findUnique({ where: { id } })
        if (!existing) return jsonError("Shipping zone not found", 404)

        const updateResult = parseValue(
            body,
            z.object({
                id: requiredString(100, "Shipping zone id"),
                name: requiredString(200, "Zone name").optional(),
                nameAr: requiredString(200, "Arabic name").optional(),
                nameEn: requiredString(200, "English name").optional(),
                price: optionalNumber("Shipping price"),
                isActive: optionalBoolean("isActive"),
            })
        )
        if (!updateResult.ok) return updateResult.response
        const data: Partial<ZoneInput> = {}
        if (updateResult.data.name !== undefined) data.name = updateResult.data.name
        if (updateResult.data.nameAr !== undefined) data.nameAr = updateResult.data.nameAr
        if (updateResult.data.nameEn !== undefined) data.nameEn = updateResult.data.nameEn
        if (updateResult.data.price !== undefined) {
            if (updateResult.data.price < 0) {
                return jsonError("Shipping price must be a number of 0 or more", 400)
            }
            data.price = updateResult.data.price
        }
        if (updateResult.data.isActive !== undefined) data.isActive = updateResult.data.isActive
        if (Object.keys(data).length === 0) {
            return jsonError("No updates provided", 400)
        }

        // Phase 0 guard (C-15): renaming a referenced zone name would
        // orphan the orders and products that store the old name.
        if (data.name && data.name !== existing.name) {
            const refs = await zoneReferences(existing.name)
            if (hasReferences(refs)) {
                return referenceConflict(
                    "rename this shipping zone",
                    refs,
                    "Keep the current name, or deactivate this zone (set isActive to false) and create a new one."
                )
            }
        }

        const zone = await prisma.shippingZone.update({ where: { id }, data })
        await logBusinessActivity(sessionUser(session), {
            action: "SHIPPING_UPDATE",
            summary: `Updated shipping zone ${zone.name}, ${zone.price} EGP, ${zone.isActive ? "active" : "inactive"}`,
            resourceType: "ShippingZone",
            resourceId: zone.id,
            req,
        })
        return NextResponse.json(zone)
    } catch (error) {
        const code = prismaErrorCode(error)
        if (code === "P2002") return jsonError("Shipping zone already exists", 409)
        if (code === "P2025") return jsonError("Shipping zone not found", 404)
        console.error("PUT shipping zone error:", error)
        return jsonError("Internal Server Error", 500)
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url)
        const id = searchParams.get("id")
        if (!id) return jsonError("Missing id", 400)

        const existing = await prisma.shippingZone.findUnique({ where: { id } })
        if (!existing) return jsonError("Shipping zone not found", 404)

        // Phase 0 guard (C-15): block when orders or products still
        // store this zone name.
        const refs = await zoneReferences(existing.name)
        if (hasReferences(refs)) {
            return referenceConflict(
                "delete this shipping zone",
                refs,
                "Deactivate this zone instead (set isActive to false) to keep order history intact."
            )
        }

        await prisma.shippingZone.delete({ where: { id } })

        await logBusinessActivity(sessionUser(session), {
            action: "SHIPPING_DELETE",
            summary: `Deleted shipping zone ${existing.name}`,
            resourceType: "ShippingZone",
            resourceId: id,
            req,
        })

        return NextResponse.json({ ok: true })
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") {
            return jsonError("Shipping zone not found", 404)
        }
        console.error("DELETE shipping zone error:", error)
        return jsonError("Internal Server Error", 500)
    }
}
