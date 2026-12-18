import { prisma } from "@/lib/db/prisma"

/**
 * R3 (B2-27): one consistency rule set for product create and
 * update, checked against the effective values (the stored row
 * merged with the partial update), so the two routes cannot
 * drift apart again:
 * - price must be above zero (a zero-price product renders as
 *   free at checkout; hide it with active=false instead),
 * - a discount must be above zero and below the price (checkout
 *   prefers discountPrice, so a discount above price was a
 *   silent price increase),
 * - the category slug must exist in the Category table,
 * - every shipping zone name must exist in ShippingZone.
 * Returns an error message, or null when consistent.
 */
export interface ProductConsistencyInput {
    price: number
    discountPrice: number | null
    category: string
    shippingZoneNames: string[] | null
}

export async function productConsistencyError(
    input: ProductConsistencyInput
): Promise<string | null> {
    if (!Number.isFinite(input.price) || input.price <= 0) {
        return "Price must be above 0. Hide the product (active false) instead of pricing it at zero."
    }
    if (input.discountPrice !== null) {
        if (!Number.isFinite(input.discountPrice) || input.discountPrice <= 0) {
            return "Discount price must be above 0, or empty for no discount."
        }
        if (input.discountPrice >= input.price) {
            return "Discount price must be below the price."
        }
    }
    // Category and zone names in existing data may carry stray
    // spaces (a live category is stored with a leading space),
    // while request validation trims submitted values. Match on
    // the trimmed name so existing catalog data keeps working
    // instead of every product save failing.
    const categories = await prisma.category.findMany({ select: { name: true } })
    const category = categories.some(
        (row) => row.name.trim() === input.category.trim()
    )
    if (!category) {
        return `Category "${input.category}" does not exist. Create it in Categories first, then assign the product.`
    }
    if (input.shippingZoneNames && input.shippingZoneNames.length > 0) {
        const zones = await prisma.shippingZone.findMany({ select: { name: true } })
        const known = new Set(zones.map((zone) => zone.name.trim()))
        const unknown = input.shippingZoneNames.filter((name) => !known.has(name.trim()))
        if (unknown.length > 0) {
            return `Shipping zone(s) do not exist: ${unknown.join(", ")}. Create them in Shipping first.`
        }
    }
    return null
}

/** Zone names from the stored JSON string form, or null. */
export function shippingZoneNamesOf(value: string | null | undefined): string[] | null {
    if (!value) return null
    try {
        const parsed: unknown = JSON.parse(value)
        return Array.isArray(parsed)
            ? parsed.filter((zone): zone is string => typeof zone === "string")
            : null
    } catch {
        return null
    }
}
