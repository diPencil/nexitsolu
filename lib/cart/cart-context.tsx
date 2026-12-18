"use client"

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react"

export type { CartItem } from "./cart-validation"
import { cappedQuantity, sanitizeCart, sanitizeCartItem, type CartItem } from "./cart-validation"

export interface CartRevalidation {
    changed: boolean
    removed: number
}

interface CartContextType {
    items: CartItem[]
    addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void
    removeItem: (id: string) => void
    updateQuantity: (id: string, quantity: number) => void
    clearCart: () => void
    revalidateCart: () => Promise<CartRevalidation>
    totalItems: number
    totalPrice: number
}

const CartContext = createContext<CartContextType | undefined>(undefined)

/**
 * R2 (A2-23) + R3 (B2-28): stored cart snapshots are validated
 * on load (lib/cart/cart-validation), every add and quantity
 * change is stock-capped including the first add, and the cart
 * revalidates against the live catalogue before checkout.
 */
export function CartProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<CartItem[]>([])

    // Load cart from localStorage on mount
    useEffect(() => {
        try {
            const saved = localStorage.getItem("nexit-cart")
            if (saved) {
                setItems(sanitizeCart(JSON.parse(saved)))
            }
        } catch (e) {}
    }, [])

    // Save cart to localStorage on change
    useEffect(() => {
        localStorage.setItem("nexit-cart", JSON.stringify(items))
    }, [items])

    const addItem = (item: Omit<CartItem, 'quantity'>, quantity = 1) => {
        const clean = sanitizeCartItem({ ...item, quantity })
        if (!clean) return
        setItems(prev => {
            const existing = prev.find(i => i.id === clean.id)
            if (existing) {
                const merged = cappedQuantity(existing.quantity + clean.quantity, clean.stock)
                if (merged === null) return prev
                return prev.map(i =>
                    i.id === clean.id ? { ...clean, quantity: merged } : i
                )
            }
            // New items are capped by stock too (A2-23, B2-28).
            return [...prev, clean]
        })
    }

    const removeItem = (id: string) => {
        setItems(prev => prev.filter(i => i.id !== id))
    }

    const updateQuantity = (id: string, quantity: number) => {
        if (!Number.isFinite(quantity) || quantity <= 0) {
            removeItem(id)
            return
        }
        setItems(prev =>
            prev.map(i => {
                if (i.id !== id) return i
                const capped = cappedQuantity(quantity, i.stock)
                return capped === null ? i : { ...i, quantity: capped }
            })
        )
    }

    const clearCart = () => setItems([])

    /**
     * Refresh every cart line from the live product endpoint.
     * Unavailable or out-of-stock products are removed, prices and
     * stock are replaced with live values, and quantities are
     * capped. Returns whether anything changed so the caller can
     * tell the customer instead of silently changing totals.
     */
    const revalidateCart = useCallback(async (): Promise<CartRevalidation> => {
        let current: CartItem[] = []
        setItems(prev => {
            current = prev
            return prev
        })
        if (current.length === 0) return { changed: false, removed: 0 }
        let changed = false
        let removed = 0
        const next: CartItem[] = []
        for (const item of current) {
            try {
                const res = await fetch(`/api/products/${encodeURIComponent(item.id)}`)
                if (!res.ok) {
                    removed += 1
                    changed = true
                    continue
                }
                const product = await res.json()
                const stock = Number(product.stock) || 0
                if (stock <= 0) {
                    removed += 1
                    changed = true
                    continue
                }
                const live: CartItem = {
                    id: item.id,
                    name: product.name || item.name,
                    nameAr: product.nameAr || item.nameAr,
                    price: Number(product.price) || item.price,
                    discountPrice: product.discountPrice
                        ? Number(product.discountPrice)
                        : undefined,
                    image: product.image || item.image,
                    quantity: Math.min(item.quantity, stock),
                    stock,
                }
                if (
                    live.price !== item.price ||
                    live.discountPrice !== item.discountPrice ||
                    live.stock !== item.stock ||
                    live.quantity !== item.quantity
                ) {
                    changed = true
                }
                next.push(live)
            } catch {
                // Network failure keeps the stored line; checkout
                // still reprices server-side.
                next.push(item)
            }
        }
        if (changed) setItems(next)
        return { changed, removed }
    }, [])

    const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)
    const totalPrice = items.reduce((sum, i) => sum + (i.discountPrice || i.price) * i.quantity, 0)

    return (
        <CartContext.Provider value={{ items, addItem, removeItem, updateQuantity, clearCart, revalidateCart, totalItems, totalPrice }}>
            {children}
        </CartContext.Provider>
    )
}

export function useCart() {
    const ctx = useContext(CartContext)
    if (!ctx) throw new Error("useCart must be used within CartProvider")
    return ctx
}
