/**
 * R3 (B2-28): cart state is unvalidated local storage, so every
 * value coming back from it (or from an add call) is checked
 * here before it can render or reach checkout. Pure functions,
 * no React, so the rules are testable on their own. Checkout
 * still reprices server-side; this keeps corrupted or
 * hand-edited carts from breaking rendering or totals.
 */
export interface CartItem {
    id: string
    name: string
    nameAr?: string
    price: number
    discountPrice?: number
    image?: string
    quantity: number
    stock: number
}

export const MAX_CART_ITEMS = 100
export const MAX_CART_QUANTITY = 1000

function cleanPrice(value: unknown): number | null {
    const price = Number(value)
    return Number.isFinite(price) && price >= 0 && price <= 100_000_000
        ? price
        : null
}

function cleanStock(value: unknown): number | null {
    const stock = Math.floor(Number(value))
    return Number.isFinite(stock) && stock >= 1 ? stock : null
}

function cleanQuantity(value: unknown, stock: number): number | null {
    const quantity = Math.floor(Number(value))
    if (!Number.isFinite(quantity) || quantity < 1) return null
    return Math.min(quantity, stock, MAX_CART_QUANTITY)
}

function cleanImage(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined
    const image = value.trim().slice(0, 2000)
    return image.startsWith("/") || image.startsWith("https://") || image.startsWith("http://")
        ? image
        : undefined
}

/** One validated line, or null when the raw value is unusable. */
export function sanitizeCartItem(raw: unknown): CartItem | null {
    if (!raw || typeof raw !== "object") return null
    const item = raw as Record<string, unknown>
    const id = typeof item.id === "string" ? item.id.trim().slice(0, 100) : ""
    const price = cleanPrice(item.price)
    const stock = cleanStock(item.stock)
    if (!id || price === null || stock === null) return null
    const quantity = cleanQuantity(item.quantity ?? 1, stock)
    if (quantity === null) return null
    const discount = cleanPrice(item.discountPrice)
    return {
        id,
        name: typeof item.name === "string" ? item.name.slice(0, 300) : "",
        nameAr: typeof item.nameAr === "string" ? item.nameAr.slice(0, 300) : undefined,
        price,
        // A discount at or above the price is not a discount.
        discountPrice: discount !== null && discount > 0 && discount < price ? discount : undefined,
        image: cleanImage(item.image),
        quantity,
        stock,
    }
}

/**
 * Validate a stored cart: shape, caps, and duplicate lines
 * merged with quantities re-capped by stock.
 */
export function sanitizeCart(value: unknown): CartItem[] {
    if (!Array.isArray(value)) return []
    const byId = new Map<string, CartItem>()
    for (const raw of value.slice(0, MAX_CART_ITEMS * 2)) {
        const item = sanitizeCartItem(raw)
        if (!item) continue
        const existing = byId.get(item.id)
        if (existing) {
            existing.quantity = Math.min(
                existing.quantity + item.quantity,
                existing.stock,
                MAX_CART_QUANTITY
            )
        } else if (byId.size < MAX_CART_ITEMS) {
            byId.set(item.id, item)
        }
    }
    return [...byId.values()]
}

/** Quantity for an add or update, capped by stock; null refuses. */
export function cappedQuantity(quantity: unknown, stock: unknown): number | null {
    const clean = cleanStock(stock)
    if (clean === null) return null
    return cleanQuantity(quantity, clean)
}
