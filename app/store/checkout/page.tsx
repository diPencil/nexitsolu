"use client"

export const dynamic = 'force-dynamic'

import { useState, useEffect, useRef, Suspense } from "react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { useSession } from "next-auth/react"
import { useCart } from "@/lib/cart/cart-context"
import Image from "next/image"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
    ArrowLeft, ArrowRight, ShoppingCart, Truck, CreditCard, Wallet,
    Smartphone, Loader2, CheckCircle, MapPin, User, Phone,
    Building2, ChevronRight, ShieldCheck, Banknote, Hash
} from "lucide-react"
import { Button } from "@/components/ui/actions/button"
import { toast } from "sonner"
import { motion, AnimatePresence } from "framer-motion"
import { Copy, Info } from "lucide-react"
import { readPublicError } from "@/lib/shared/public-form-error"
import { Input } from "@/components/ui/forms/input"
import { Textarea } from "@/components/ui/forms/textarea"
import { NativeSelect } from "@/components/ui/forms/native-select"

const DEPOSIT_PERCENT = 30 // 30% deposit option

function CheckoutContent() {
    const { lang, t } = useLanguage()
    const { data: session, status } = useSession()
    const router = useRouter()
    const searchParams = useSearchParams()
    const { items, clearCart, revalidateCart, totalPrice } = useCart()

    // R1 (A2-01): Buy Now carries only the product id, the
    // selected quantity, and an optional shipping city. The
    // product itself is refetched, so the summary price, name,
    // and stock are the live server values, never URL data a
    // hand-edited link could change. The legacy buyNow JSON
    // param is still accepted for its id and quantity only;
    // every other field in it is ignored.
    const buyNowIdParam = searchParams.get("buyNowId")
    const legacyBuyNowParam = searchParams.get("buyNow")
    let legacyBuyNow: any = null
    if (!buyNowIdParam && legacyBuyNowParam) {
        try {
            legacyBuyNow = JSON.parse(decodeURIComponent(legacyBuyNowParam))
        } catch {
            legacyBuyNow = null
        }
    }
    const buyNowId = buyNowIdParam || (legacyBuyNow?.id ? String(legacyBuyNow.id) : null)
    const requestedQty = (() => {
        const raw = searchParams.get("qty") ?? legacyBuyNow?.quantity
        const parsed = Number(raw)
        return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 100) : 1
    })()
    const buyNowCity = searchParams.get("city") || legacyBuyNow?.city || ""

    const [buyNowProduct, setBuyNowProduct] = useState<any>(null)
    const [buyNowState, setBuyNowState] = useState<"idle" | "loading" | "error" | "out">(
        buyNowId ? "loading" : "idle"
    )
    const [buyNowQty, setBuyNowQty] = useState(requestedQty)
    const [qtyCapped, setQtyCapped] = useState(false)

    useEffect(() => {
        if (!buyNowId) return
        let cancelled = false
        setBuyNowState("loading")
        fetch(`/api/products/${encodeURIComponent(buyNowId)}`)
            .then(async (res) => {
                if (!res.ok) throw new Error("product load failed")
                return res.json()
            })
            .then((product) => {
                if (cancelled) return
                const stock = typeof product?.stock === "number" ? product.stock : 0
                if (!product?.id || stock <= 0) {
                    setBuyNowProduct(product?.id ? product : null)
                    setBuyNowState("out")
                    return
                }
                setBuyNowProduct(product)
                setBuyNowState("idle")
                if (requestedQty > stock) {
                    setBuyNowQty(stock)
                    setQtyCapped(true)
                } else {
                    setBuyNowQty(requestedQty)
                    setQtyCapped(false)
                }
            })
            .catch(() => {
                if (!cancelled) setBuyNowState("error")
            })
        return () => { cancelled = true }
    }, [buyNowId, requestedQty])

    // Determine which items we are checking out
    const checkoutItems = buyNowId
        ? (buyNowProduct && buyNowState === "idle" ? [{ ...buyNowProduct, quantity: buyNowQty }] : [])
        : items
    const orderTotal = buyNowId
        ? (buyNowProduct && buyNowState === "idle"
            ? (buyNowProduct.discountPrice || buyNowProduct.price) * buyNowQty
            : 0)
        : totalPrice

    const [step, setStep] = useState<1 | 2 | 3>(1) // 1=Shipping, 2=Payment, 3=Confirm
    const [isLoading, setIsLoading] = useState(false)
    // One idempotency key per checkout attempt: a double click or a
    // retried request returns the same order instead of duplicating
    // it (C-12). A new key is minted only after a failed attempt.
    const checkoutKeyRef = useRef<string>(
        typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `checkout-${Date.now()}-${Math.random().toString(36).slice(2)}`
    )
    const [orderDone, setOrderDone] = useState<string | null>(null)

    // Payment options
    const [paymentMethod, setPaymentMethod] = useState<"CASH_ON_DELIVERY" | "EWALLET" | "INSTAPAY">("CASH_ON_DELIVERY")
    const [paymentType, setPaymentType] = useState<"FULL" | "DEPOSIT">("FULL")
    // Transfer details (required for E-Wallet & InstaPay)
    const [senderPhone, setSenderPhone] = useState("")
    const [transactionId, setTransactionId] = useState("")
    const needsTransferDetails = paymentMethod === "EWALLET" || paymentMethod === "INSTAPAY"

    const [shipping, setShipping] = useState({
        name: "",
        phone: "",
        address: "",
        city: "",
    })

    const [zones, setZones] = useState<any[]>([])
    const [shippingFee, setShippingFee] = useState(0)
    // R1 (A2-22 basics): a zones load failure is shown with a
    // retry instead of an empty governorate list dead end.
    const [zonesError, setZonesError] = useState(false)
    const [zonesNonce, setZonesNonce] = useState(0)

    // R2 (A2-22): Egyptian mobile validation. Arabic-Indic digits
    // and +20 / 0020 prefixes are normalized before checking, so
    // real numbers pass and placeholder text does not.
    const normalizePhone = (value: string) =>
        value
            .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
            .replace(/[\s()-]/g, "")
            .replace(/^\+20/, "0")
            .replace(/^0020/, "0")
    const isValidPhone = (value: string) =>
        /^01[0125]\d{8}$/.test(normalizePhone(value))
    const isValidTransactionId = (value: string) =>
        /^[A-Za-z0-9-]{4,64}$/.test(value.trim())

    // R2 (A2-23): cart lines are refreshed from the live
    // catalogue before checkout totals are trusted.
    const cartRevalidatedRef = useRef(false)
    useEffect(() => {
        if (buyNowId || cartRevalidatedRef.current || items.length === 0) return
        cartRevalidatedRef.current = true
        revalidateCart().then((result) => {
            if (result.removed > 0) toast.error(t("common.item_unavailable"))
            else if (result.changed) toast.info(t("common.price_changed"))
        })
    }, [buyNowId, items.length, revalidateCart, t])

    useEffect(() => {
        // Fetch shipping zones
        setZonesError(false)
        fetch("/api/admin/shipping")
            .then(async (res) => {
                if (!res.ok) throw new Error("zones load failed")
                return res.json()
            })
            .then(data => {
                if (!Array.isArray(data)) throw new Error("zones load failed")
                const activeZones = data.filter((z: any) => z.isActive)
                setZones(activeZones)
                if (activeZones.length === 0) setZonesError(true)
            })
            .catch(() => {
                setZones([])
                setZonesError(true)
            })
    }, [zonesNonce])

    useEffect(() => {
        const zone = zones.find(z => z.name === shipping.city)
        setShippingFee(zone ? zone.price : 0)
    }, [shipping.city, zones])

    useEffect(() => {
        if (status === "unauthenticated") {
            router.push("/login?redirect=/store/checkout")
        }
    }, [status])

    // Pre-fill from user profile / localStorage / buyNow
    useEffect(() => {
        let cityToSet = ""

        // 1. Check the Buy Now shipping city, if one was chosen
        if (buyNowCity) {
            cityToSet = buyNowCity
        }
        
        // 2. If not, check localStorage
        if (!cityToSet) {
            cityToSet = localStorage.getItem('nexit_shipping_city') || ""
        }

        // 3. If not, check session
        if (!cityToSet && session?.user) {
            const user = session.user as any
            cityToSet = user.governorate || ""
        }

        // R2 (A2-22, A2-28): prefill fills empty fields only, so
        // a session refresh never overwrites what the customer
        // typed. A stored governorate (which may be a bilingual
        // label from older registration) is resolved to the
        // shipping zone name it belongs to.
        const resolvedCity = (() => {
            if (!cityToSet) return ""
            const exact = zones.find(z => z.name === cityToSet)
            if (exact) return exact.name
            const lower = cityToSet.toLowerCase()
            const match = zones.find(z =>
                lower.includes(String(z.nameEn || "").toLowerCase()) ||
                (z.nameAr && cityToSet.includes(z.nameAr)) ||
                lower.includes(String(z.name || "").toLowerCase())
            )
            return match ? match.name : cityToSet
        })()
        const user = session?.user as any
        setShipping(prev => {
            const next = {
                ...prev,
                name: prev.name || user?.name || "",
                phone: prev.phone || user?.phone || "",
                city: prev.city || resolvedCity,
            }
            return next.name === prev.name &&
                next.phone === prev.phone &&
                next.city === prev.city
                ? prev
                : next
        })
    }, [status, session, buyNowCity, zones])

    if (status === "loading") {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <Loader2 className="w-10 h-10 animate-spin text-[#0066FF]" />
            </div>
        )
    }

    if (buyNowId && buyNowState === "loading" && !orderDone) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center" role="status">
                <Loader2 className="w-10 h-10 animate-spin text-[#0066FF]" />
            </div>
        )
    }

    if (buyNowId && (buyNowState === "error" || buyNowState === "out") && !orderDone) {
        return (
            <div className="min-h-screen bg-background pt-32 text-center text-foreground px-4" role="alert">
                <ShoppingCart className="w-16 h-16 text-muted-foreground/80 mx-auto mb-4" />
                <h1 className="text-2xl font-bold mb-4">
                    {buyNowState === "out"
                        ? (lang === 'ar' ? 'نفذت كمية هذا المنتج' : 'This product is out of stock')
                        : (lang === 'ar' ? 'تعذر تحميل المنتج' : 'Could not load this product')}
                </h1>
                <Link href="/store" className="text-[#0066FF] hover:underline">{lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}</Link>
            </div>
        )
    }

    if (checkoutItems.length === 0 && !orderDone) {
        return (
            <div className="min-h-screen bg-background pt-32 text-center text-foreground">
                <ShoppingCart className="w-16 h-16 text-muted-foreground/80 mx-auto mb-4" />
                <h1 className="text-2xl font-bold mb-4">{lang === 'ar' ? 'لا توجد منتجات للشراء' : 'No items to checkout'}</h1>
                <Link href="/store" className="text-[#0066FF] hover:underline">{lang === 'ar' ? 'العودة للمتجر' : 'Back to Store'}</Link>
            </div>
        )
    }

    const totalWithShipping = orderTotal + shippingFee
    const depositAmount = +(totalWithShipping * DEPOSIT_PERCENT / 100).toFixed(2)
    const paidAmount = paymentType === "FULL" ? totalWithShipping : depositAmount
    const remainingAmount = +(totalWithShipping - depositAmount).toFixed(2)

    const handlePlaceOrder = async () => {
        if (isLoading || orderDone) return
        if (!shipping.name || !shipping.phone || !shipping.address || !shipping.city) {
            toast.error(lang === 'ar' ? 'من فضلك أكمل بيانات الشحن' : 'Please complete shipping info')
            setStep(1)
            return
        }
        if (!isValidPhone(shipping.phone)) {
            toast.error(t("common.invalid_phone"))
            setStep(1)
            return
        }
        if (needsTransferDetails && !isValidPhone(senderPhone)) {
            toast.error(t("common.invalid_phone"))
            setStep(2)
            return
        }
        if (needsTransferDetails && !isValidTransactionId(transactionId)) {
            toast.error(lang === 'ar' ? 'أدخل رقم عملية صحيح' : 'Enter a valid transaction ID')
            setStep(2)
            return
        }

        setIsLoading(true)
        try {
            const res = await fetch("/api/orders", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    items: checkoutItems.map((item: any) => ({
                        productId: item.id,
                        quantity: item.quantity,
                        price: item.discountPrice || item.price
                    })),
                    total: totalWithShipping,
                    shippingFee,
                    paidAmount,
                    paymentMethod,
                    paymentType,
                    senderPhone: needsTransferDetails ? senderPhone : undefined,
                    transactionId: needsTransferDetails ? transactionId : undefined,
                    shippingName: shipping.name,
                    shippingPhone: shipping.phone,
                    shippingAddress: shipping.address,
                    shippingCity: shipping.city,
                    checkoutKey: checkoutKeyRef.current,
                })
            })

            if (res.ok) {
                const order = await res.json()
                if (!buyNowId) clearCart()
                setOrderDone(order.orderNumber)
            } else {
                toast.error(
                    await readPublicError(
                        res,
                        lang,
                        lang === 'ar' ? "فشل تأكيد الطلب" : "Failed to place order"
                    )
                )
            }
        } catch {
            toast.error(lang === 'ar' ? "خطأ في الاتصال" : "Connection error")
        } finally {
            setIsLoading(false)
        }
    }

    // ── SUCCESS SCREEN ──
    if (orderDone) {
        return (
            <div className="min-h-screen bg-background pt-32 pb-20 px-4 flex items-center justify-center font-sans">
                <div className="max-w-md w-full text-center">
                    <div className="w-24 h-24 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center mx-auto mb-8">
                        <CheckCircle className="w-12 h-12 text-green-500" />
                    </div>
                    <h1 className="text-3xl font-bold text-foreground mb-3">
                        {needsTransferDetails
                            ? t("common.payment_order_received")
                            : lang === 'ar' ? 'تم تأكيد طلبك!' : 'Order Confirmed!'}
                    </h1>
                    {needsTransferDetails && (
                        <div className="mb-6 rounded-2xl border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-start">
                            <p className="text-sm font-black text-yellow-500">
                                {t("common.payment_awaiting_verification")}
                            </p>
                            <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                                {t("common.payment_awaiting_verification_body")}
                            </p>
                        </div>
                    )}
                    <p className="text-muted-foreground mb-2">
                        {lang === 'ar' ? 'رقم الطلب' : 'Order Number'}
                    </p>
                    <div className="text-2xl font-black text-[#0066FF] mb-8 tracking-widest">{orderDone}</div>

                    <div className="bg-card border border-border rounded-3xl p-6 mb-8 text-start space-y-3">
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{lang === 'ar' ? 'إجمالي المنتجات' : 'Products Total'}</span>
                            <span className="text-foreground font-bold">{orderTotal.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{lang === 'ar' ? 'الشحن' : 'Shipping'}</span>
                            <span className="text-[#0066FF] font-bold">{shippingFee.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                        </div>
                        <div className="flex justify-between text-sm pt-2 border-t border-border">
                            <span className="text-muted-foreground font-bold">{lang === 'ar' ? 'الإجمالي الكلي' : 'Grand Total'}</span>
                            <span className="text-foreground font-black">{totalWithShipping.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{paymentMethod === 'CASH_ON_DELIVERY' ? (lang === 'ar' ? 'المستحق عند الاستلام' : 'Due on Delivery') : t("common.payment_amount_pending_verification")}</span>
                            <span className="text-green-400 font-bold">{paidAmount.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                        </div>
                        {paymentType === "DEPOSIT" && (
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">{lang === 'ar' ? 'المتبقي عند الاستلام' : 'Remaining on Delivery'}</span>
                                <span className="text-yellow-400 font-bold">{remainingAmount.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{lang === 'ar' ? 'طريقة الدفع' : 'Payment'}</span>
                            <span className="text-foreground font-bold capitalize">{paymentMethod.replace(/_/g, " ")}</span>
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        <Button asChild className="w-full h-12 rounded-2xl bg-[#0066FF] hover:bg-blue-500 font-bold">
                            <Link href="/profile">
                                {lang === 'ar' ? 'تتبع طلبك' : 'Track Your Order'}
                            </Link>
                        </Button>
                        <Button asChild variant="outline" className="w-full h-12 rounded-2xl border-border hover:bg-accent/30 text-foreground">
                            <Link href="/store">
                                {lang === 'ar' ? 'مواصلة التسوق' : 'Continue Shopping'}
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-background pt-28 pb-20 px-4 md:px-6 font-sans text-foreground" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            <div className="max-w-5xl mx-auto">
                {/* Header */}
                <div className="flex items-center gap-4 mb-10">
                    <button type="button" aria-label={lang === 'ar' ? 'رجوع' : 'Back'} onClick={() => router.back()} className="min-h-10 min-w-10 flex items-center justify-center rounded-xl bg-secondary border border-border hover:bg-muted transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
                        {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                    </button>
                    <div>
                        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
                            {lang === 'ar' ? 'إتمام الشراء' : 'Checkout'}
                        </h1>
                        <p className="text-muted-foreground text-sm">{lang === 'ar' ? 'أكمل تفاصيل طلبك' : 'Complete your order details'}</p>
                    </div>
                </div>

                {/* Steps */}
                <div className="flex items-center gap-2 mb-10">
                    {[
                        { n: 1, label: lang === 'ar' ? 'الشحن' : 'Shipping' },
                        { n: 2, label: lang === 'ar' ? 'الدفع' : 'Payment' },
                        { n: 3, label: lang === 'ar' ? 'التأكيد' : 'Confirm' },
                    ].map((s, i, arr) => (
                        <div key={s.n} className="flex items-center gap-2 flex-1">
                            <button
                                type="button"
                                disabled={s.n >= step}
                                aria-current={step === s.n ? "step" : undefined}
                                onClick={() => { if (s.n < step) setStep(s.n as 1|2|3) }}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all flex-1 justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default ${step === s.n ? ' shadow-[0_0_20px_rgba(0,102,255,0.3)]' : step > s.n ? 'bg-green-500/10 text-green-400 border border-green-500/20 cursor-pointer' : 'bg-secondary text-muted-foreground border border-border'}`}
                            >
                                {step > s.n ? <CheckCircle className="w-4 h-4" /> : <span className="w-5 h-5 rounded-full border-2 border-current flex items-center justify-center text-xs">{s.n}</span>}
                                <span className="hidden sm:block">{s.label}</span>
                            </button>
                            {i < arr.length - 1 && <ChevronRight className="w-4 h-4 text-muted-foreground/80 shrink-0" />}
                        </div>
                    ))}
                </div>

                <div className="grid lg:grid-cols-3 gap-8">
                    {/* Left: Steps Content */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* ── STEP 1: SHIPPING ── */}
                        {step === 1 && (
                            <div className="bg-card border border-border rounded-3xl p-6 md:p-8 space-y-5">
                                <h2 className="text-lg font-bold flex items-center gap-2">
                                    <Truck className="w-5 h-5 text-[#0066FF]" />
                                    {lang === 'ar' ? 'بيانات الشحن' : 'Shipping Details'}
                                </h2>

                                <div className="grid sm:grid-cols-2 gap-4">
                                    {[
                                        { key: 'name', label: lang === 'ar' ? 'الاسم الكامل' : 'Full Name', icon: User, type: 'text', autoComplete: 'name' },
                                        { key: 'phone', label: lang === 'ar' ? 'رقم الهاتف' : 'Phone Number', icon: Phone, type: 'tel', autoComplete: 'tel' },
                                    ].map(f => (
                                        <div key={f.key}>
                                            <label htmlFor={`checkout-${f.key}`} className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 block">{f.label}</label>
                                            <div className="relative">
                                                <f.icon aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 inset-s-4 w-4 h-4 text-muted-foreground" />
                                                <Input variant="bare"
                                                    id={`checkout-${f.key}`}
                                                    type={f.type}
                                                    autoComplete={f.autoComplete}
                                                    dir={f.key === 'phone' ? 'ltr' : undefined}
                                                    aria-invalid={f.key === 'phone' && shipping.phone.length > 0 && !isValidPhone(shipping.phone)}
                                                    aria-describedby={f.key === 'phone' ? 'checkout-phone-error' : undefined}
                                                    value={(shipping as any)[f.key]}
                                                    onChange={e => setShipping(p => ({ ...p, [f.key]: e.target.value }))}
                                                    className="w-full bg-secondary border border-border rounded-xl h-12 ps-11 pe-4 text-sm text-foreground focus:border-[#0066FF] transition-colors"
                                                />
                                            </div>
                                            {f.key === 'phone' && shipping.phone.length > 0 && !isValidPhone(shipping.phone) && (
                                                <p id="checkout-phone-error" role="alert" className="mt-1.5 text-xs text-red-400">
                                                    {t("common.invalid_phone")}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                <div>
                                    <label htmlFor="checkout-city" className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 block">
                                        {lang === 'ar' ? 'المدينة / المحافظة' : 'City / Governorate'}
                                    </label>
                                    <div className="relative">
                                        <Building2 aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 inset-s-4 w-4 h-4 text-muted-foreground" />
                                        <NativeSelect
                                            id="checkout-city"
                                            autoComplete="address-level1"
                                            value={shipping.city}
                                            onChange={e => setShipping(p => ({ ...p, city: e.target.value }))}
                                            className="w-full bg-secondary border border-border rounded-xl h-12 ps-11 pe-4 text-sm text-foreground focus:border-[#0066FF] transition-colors appearance-none cursor-pointer"
                                        >
                                            <option value="" className="bg-card text-muted-foreground">{lang === 'ar' ? 'اختر المحافظة...' : 'Select Governorate...'}</option>
                                            {zones.map(z => (
                                                <option key={z.name} value={z.name} className="bg-card text-foreground">
                                                    {lang === 'ar' ? z.nameAr : z.nameEn} ({z.price} {t("common.currency")})
                                                </option>
                                            ))}
                                            {!zones.length && shipping.city && (
                                                <option value={shipping.city} className="bg-card text-foreground">{shipping.city}</option>
                                            )}
                                        </NativeSelect>
                                    </div>
                                    {zonesError && (
                                        <div className="mt-2 flex items-center gap-3" role="alert">
                                            <p className="text-xs text-red-400">
                                                {lang === 'ar' ? 'تعذر تحميل مناطق الشحن.' : 'Could not load shipping zones.'}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => setZonesNonce(n => n + 1)}
                                                className="text-xs font-bold text-[#0066FF] hover:underline"
                                            >
                                                {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="checkout-address" className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 block">
                                        {lang === 'ar' ? 'عنوان التسليم التفصيلي' : 'Detailed Delivery Address'}
                                    </label>
                                    <div className="relative">
                                        <MapPin aria-hidden="true" className="absolute top-3.5 inset-s-4 w-4 h-4 text-muted-foreground" />
                                        <Textarea variant="bare"
                                            id="checkout-address"
                                            autoComplete="street-address"
                                            rows={3}
                                            value={shipping.address}
                                            onChange={e => setShipping(p => ({ ...p, address: e.target.value }))}
                                            placeholder={lang === 'ar' ? 'الشارع، رقم المبنى، الشقة، أي علامات مميزة...' : 'Street, building no., apartment, landmarks...'}
                                            className="w-full bg-secondary border border-border rounded-xl py-3 ps-11 pe-4 text-sm text-foreground focus:border-[#0066FF] transition-colors resize-none"
                                        />
                                    </div>
                                </div>

                                <Button
                                    onClick={() => {
                                        if (!shipping.name || !shipping.phone || !shipping.address || !shipping.city) {
                                            toast.error(lang === 'ar' ? 'أكمل جميع الحقول المطلوبة' : 'Please fill all required fields')
                                            return
                                        }
                                        if (!isValidPhone(shipping.phone)) {
                                            toast.error(t("common.invalid_phone"))
                                            return
                                        }
                                        setStep(2)
                                    }}
                                    className="w-full h-13 rounded-2xl bg-[#0066FF] hover:bg-blue-500 font-bold text-base mt-2"
                                >
                                    {lang === 'ar' ? 'التالي: طريقة الدفع' : 'Next: Payment Method'}
                                </Button>
                            </div>
                        )}

                        {/* ── STEP 2: PAYMENT ── */}
                        {step === 2 && (
                            <div className="bg-card border border-border rounded-3xl p-6 md:p-8 space-y-6">
                                <h2 className="text-lg font-bold flex items-center gap-2">
                                    <CreditCard className="w-5 h-5 text-[#0066FF]" />
                                    {lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'}
                                </h2>

                                {/* Payment Methods */}
                                <div className="grid gap-3" role="radiogroup" aria-label={lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'}>
                                    {[
                                        {
                                            id: 'CASH_ON_DELIVERY',
                                            icon: Banknote,
                                            label: lang === 'ar' ? 'كاش عند الاستلام' : 'Cash on Delivery',
                                            desc: lang === 'ar' ? 'ادفع نقداً عند استلام طلبك' : 'Pay cash when you receive your order',
                                            color: 'text-green-400'
                                        },
                                        {
                                            id: 'EWALLET',
                                            icon: Wallet,
                                            label: lang === 'ar' ? 'محفظة إلكترونية' : 'E-Wallet',
                                            desc: lang === 'ar' ? 'فودافون كاش، اورانج كاش، إتصالات كاش' : 'Vodafone Cash, Orange Cash, Etisalat Cash',
                                            color: 'text-orange-400'
                                        },
                                        {
                                            id: 'INSTAPAY',
                                            icon: Smartphone,
                                            label: 'InstaPay',
                                            desc: lang === 'ar' ? 'ادفع عبر تطبيق InstaPay' : 'Pay via InstaPay app',
                                            color: 'text-purple-400'
                                        },
                                    ].map(m => (
                                        <button
                                            key={m.id}
                                            type="button"
                                            role="radio"
                                            aria-checked={paymentMethod === m.id}
                                            onClick={() => {
                                                setPaymentMethod(m.id as any);
                                                if (m.id === 'CASH_ON_DELIVERY') setPaymentType("FULL");
                                            }}
                                            className={`flex items-center gap-4 p-4 rounded-2xl border text-start transition-all ${paymentMethod === m.id ? 'bg-[#0066FF]/10 border-[#0066FF]' : 'bg-secondary border-border hover:border-border/80'}`}
                                        >
                                            <div className={`w-11 h-11 rounded-xl flex items-center justify-center bg-muted shrink-0 ${paymentMethod === m.id ? 'bg-[#0066FF]/20' : ''}`}>
                                                <m.icon className={`w-5 h-5 ${paymentMethod === m.id ? 'text-[#0066FF]' : m.color}`} />
                                            </div>
                                            <div className="flex-1">
                                                <p className="font-bold text-sm text-foreground">{m.label}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">{m.desc}</p>
                                            </div>
                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentMethod === m.id ? 'border-[#0066FF] bg-[#0066FF]' : 'border-border'}`}>
                                                {paymentMethod === m.id && <div className="w-2 h-2 rounded-full bg-white" />}
                                            </div>
                                        </button>
                                    ))}
                                </div>

                                {/* Transfer details, shown only for E-Wallet / InstaPay */}
                                {needsTransferDetails && (
                                    <div className="rounded-2xl border border-[#0066FF]/30 bg-[#0066FF]/5 p-5 space-y-4">
                                        <p className="text-xs font-black text-[#0066FF] uppercase tracking-widest flex items-center gap-2">
                                            <Smartphone className="w-4 h-4" />
                                            {lang === 'ar' ? 'بيانات التحويل المطلوبة' : 'Transfer Details (Required)'}
                                        </p>
                                        <p className="text-xs text-muted-foreground leading-relaxed">
                                            {t("common.payment_verification_note")}
                                        </p>

                                        {/* Sender phone */}
                                        <div>
                                            <label htmlFor="checkout-sender-phone" className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 block">
                                                {lang === 'ar' ? 'رقم الهاتف المحوَّل منه *' : 'Sender Phone Number *'}
                                            </label>
                                            <div className="relative">
                                                <Phone aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 inset-s-4 w-4 h-4 text-muted-foreground" />
                                                <Input variant="bare"
                                                    id="checkout-sender-phone"
                                                    type="tel"
                                                    autoComplete="tel"
                                                    dir="ltr"
                                                    aria-invalid={senderPhone.length > 0 && !isValidPhone(senderPhone)}
                                                    required
                                                    value={senderPhone}
                                                    onChange={e => setSenderPhone(e.target.value)}
                                                    placeholder={lang === 'ar' ? 'مثال: 01001234567' : 'e.g. 01001234567'}
                                                    className={`w-full bg-secondary border ${senderPhone && isValidPhone(senderPhone) ? 'border-green-500/50' : 'border-border'} rounded-xl h-12 ps-11 pe-4 text-sm text-foreground focus:border-[#0066FF] transition-colors`}
                                                />
                                            </div>
                                        </div>

                                        {/* Transaction ID */}
                                        <div>
                                            <label htmlFor="checkout-transaction-id" className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 block">
                                                {lang === 'ar' ? 'رقم العملية / كود التحويل *' : 'Transaction ID / Reference Code *'}
                                            </label>
                                            <div className="relative">
                                                <Hash aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 inset-s-4 w-4 h-4 text-muted-foreground" />
                                                <Input variant="bare"
                                                    id="checkout-transaction-id"
                                                    type="text"
                                                    autoComplete="off"
                                                    dir="ltr"
                                                    aria-invalid={transactionId.length > 0 && !isValidTransactionId(transactionId)}
                                                    required
                                                    value={transactionId}
                                                    onChange={e => setTransactionId(e.target.value)}
                                                    placeholder={lang === 'ar' ? 'أدخل رقم العملية أو كود التأكيد' : 'Enter transaction ID or confirmation code'}
                                                    className={`w-full bg-secondary border ${transactionId && isValidTransactionId(transactionId) ? 'border-green-500/50' : 'border-border'} rounded-xl h-12 ps-11 pe-4 text-sm text-foreground focus:border-[#0066FF] transition-colors`}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {paymentMethod !== "CASH_ON_DELIVERY" && (
                                    <div>
                                        <h3 className="text-sm font-bold text-muted-foreground mb-3 uppercase tracking-widest">
                                            {lang === 'ar' ? 'نوع الدفع' : 'Payment Amount'}
                                        </h3>
                                        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={lang === 'ar' ? 'نوع الدفع' : 'Payment Amount'}>
                                            <button
                                                type="button"
                                                role="radio"
                                                aria-checked={paymentType === "FULL"}
                                                onClick={() => setPaymentType("FULL")}
                                                className={`p-4 rounded-2xl border text-start transition-all ${paymentType === "FULL" ? 'bg-[#0066FF]/10 border-[#0066FF]' : 'bg-secondary border-border hover:border-border/80'}`}
                                            >
                                                <p className="font-black text-foreground text-lg">{totalWithShipping.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</p>
                                                <p className={`text-xs mt-1 font-bold ${paymentType === "FULL" ? 'text-[#0066FF]' : 'text-muted-foreground'}`}>
                                                    {lang === 'ar' ? 'الدفع الكامل' : 'Full Payment'}
                                                </p>
                                                <p className="text-[10px] text-muted-foreground/80 mt-0.5">
                                                    {lang === 'ar' ? 'ادفع كل المبلغ الآن' : 'Pay everything now'}
                                                </p>
                                            </button>

                                            <button
                                                type="button"
                                                role="radio"
                                                aria-checked={paymentType === "DEPOSIT"}
                                                onClick={() => setPaymentType("DEPOSIT")}
                                                className={`p-4 rounded-2xl border text-start transition-all ${paymentType === "DEPOSIT" ? 'bg-[#0066FF]/10 border-[#0066FF]' : 'bg-secondary border-border hover:border-border/80'}`}
                                            >
                                                <p className="font-black text-foreground text-lg">{depositAmount.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</p>
                                                <p className={`text-xs mt-1 font-bold ${paymentType === "DEPOSIT" ? 'text-[#0066FF]' : 'text-muted-foreground'}`}>
                                                    {lang === 'ar' ? `عربون ${DEPOSIT_PERCENT}%` : `${DEPOSIT_PERCENT}% Deposit`}
                                                </p>
                                                <p className="text-[10px] text-muted-foreground/80 mt-0.5">
                                                    {lang === 'ar' ? `والباقي ${remainingAmount} ج.م عند الاستلام` : `${remainingAmount} ${t("common.currency")} on delivery`}
                                                </p>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className="flex gap-3 pt-2">
                                    <Button variant="outline" onClick={() => setStep(1)} className="flex-1 h-12 rounded-2xl border-border hover:bg-accent/30 text-foreground">
                                        {lang === 'ar' ? 'السابق' : 'Back'}
                                    </Button>
                                    <Button
                                        onClick={() => {
                                            if (needsTransferDetails && !isValidPhone(senderPhone)) {
                                                toast.error(t("common.invalid_phone"))
                                                return
                                            }
                                            if (needsTransferDetails && !isValidTransactionId(transactionId)) {
                                                toast.error(lang === 'ar' ? 'أدخل رقم عملية صحيح' : 'Enter a valid transaction ID')
                                                return
                                            }
                                            setStep(3)
                                        }}
                                        className="flex-1 h-12 rounded-2xl bg-[#0066FF] hover:bg-blue-500 font-bold"
                                    >
                                        {lang === 'ar' ? 'مراجعة الطلب' : 'Review Order'}
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* ── STEP 3: CONFIRM ── */}
                        {step === 3 && (
                            <div className="bg-card border border-border rounded-3xl p-6 md:p-8 space-y-6">
                                <h2 className="text-lg font-bold flex items-center gap-2">
                                    <CheckCircle className="w-5 h-5 text-[#0066FF]" />
                                    {lang === 'ar' ? 'مراجعة وتأكيد الطلب' : 'Review & Confirm Order'}
                                </h2>

                                {/* Shipping Summary */}
                                <div className="bg-secondary rounded-2xl p-4 space-y-2">
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-2">
                                        <Truck className="w-4 h-4" /> {lang === 'ar' ? 'تفاصيل الشحن' : 'Shipping Info'}
                                    </p>
                                    <div className="grid sm:grid-cols-2 gap-2 text-sm">
                                        <div><span className="text-muted-foreground">{lang === 'ar' ? 'الاسم: ' : 'Name: '}</span><span className="text-foreground font-bold">{shipping.name}</span></div>
                                        <div><span className="text-muted-foreground">{lang === 'ar' ? 'الهاتف: ' : 'Phone: '}</span><span className="text-foreground font-bold">{shipping.phone}</span></div>
                                        <div className="sm:col-span-2"><span className="text-muted-foreground">{lang === 'ar' ? 'العنوان: ' : 'Address: '}</span><span className="text-foreground font-bold">{shipping.city} - {shipping.address}</span></div>
                                    </div>
                                </div>

                                {/* Payment Summary */}
                                <div className="bg-secondary rounded-2xl p-4 space-y-2">
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-2">
                                        <CreditCard className="w-4 h-4" /> {lang === 'ar' ? 'تفاصيل الدفع' : 'Payment Info'}
                                    </p>
                                    <div className="grid sm:grid-cols-2 gap-2 text-sm">
                                        <div><span className="text-muted-foreground">{lang === 'ar' ? 'الطريقة: ' : 'Method: '}</span><span className="text-foreground font-bold">{paymentMethod.replace(/_/g, " ")}</span></div>
                                        <div><span className="text-muted-foreground">{lang === 'ar' ? 'النوع: ' : 'Type: '}</span><span className="text-foreground font-bold">{paymentType === "FULL" ? (lang === 'ar' ? 'دفع كامل' : 'Full Payment') : (lang === 'ar' ? 'عربون' : 'Deposit')}</span></div>
                                        <div><span className="text-muted-foreground">{paymentMethod === 'CASH_ON_DELIVERY' && paymentType === 'FULL' ? (lang === 'ar' ? 'المستحق عند الاستلام: ' : 'Due on Delivery: ') : (lang === 'ar' ? 'المدفوع الآن: ' : 'Paying Now: ')}</span><span className="text-[#0066FF] font-black">{paidAmount.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span></div>
                                        {paymentType === "DEPOSIT" && (
                                            <div><span className="text-muted-foreground">{lang === 'ar' ? 'على الاستلام: ' : 'On Delivery: '}</span><span className="text-yellow-400 font-black">{remainingAmount.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span></div>
                                        )}
                                    </div>
                                </div>

                                <div className="flex gap-3 pt-2">
                                    <Button variant="outline" onClick={() => setStep(2)} className="flex-1 h-12 rounded-2xl border-border hover:bg-accent/30 text-foreground">
                                        {lang === 'ar' ? 'السابق' : 'Back'}
                                    </Button>
                                    <Button
                                        onClick={handlePlaceOrder}
                                        disabled={isLoading}
                                        className="flex-1 h-12 rounded-2xl bg-[#0066FF] hover:bg-blue-500 font-bold text-base"
                                    >
                                        {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (lang === 'ar' ? 'تأكيد الطلب' : 'Place Order')}
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right: Order Summary */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-24 space-y-4">
                            <div className="rounded-3xl bg-card border border-border p-6 space-y-4">
                                <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-widest">
                                    {lang === 'ar' ? 'ملخص الطلب' : 'Order Summary'}
                                </h2>

                                {qtyCapped && (
                                    <p className="text-xs text-yellow-500" role="status">
                                        {lang === 'ar'
                                            ? `الكمية المتاحة ${buyNowQty} فقط، تم تعديل الكمية المطلوبة.`
                                            : `Only ${buyNowQty} in stock, so the quantity was adjusted.`}
                                    </p>
                                )}
                                <div className="space-y-3 max-h-72 overflow-y-auto pe-1">
                                    {checkoutItems.map((item: any) => {
                                        const itemPrice = item.discountPrice || item.price
                                        const name = lang === 'ar' ? (item.nameAr || item.name) : item.name
                                        return (
                                            <div key={item.id} className="flex gap-3 items-center">
                                                <div className="relative w-14 h-14 rounded-xl bg-secondary overflow-hidden shrink-0">
                                                    <Image src={item.image || "/placeholder.svg"} alt={name} fill sizes="56px" onError={(e) => { e.currentTarget.src = "/placeholder.svg" }} className="object-cover" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-medium text-foreground truncate">{name}</p>
                                                    <p className="text-xs text-muted-foreground">x{item.quantity}</p>
                                                </div>
                                                 <span className="text-sm font-bold text-foreground shrink-0">{(itemPrice * item.quantity).toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                                            </div>
                                        )
                                    })}
                                </div>

                                <div className="h-px bg-border" />

                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>{lang === 'ar' ? 'المجموع' : 'Subtotal'}</span>
                                        <span className="text-foreground">{orderTotal.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                                    </div>
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>{lang === 'ar' ? 'الشحن' : 'Shipping'}</span>
                                         <span className={shippingFee > 0 ? "text-[#0066FF] font-bold" : "text-green-400 font-bold"}>
                                             {!shipping.city
                                                 ? (lang === 'ar' ? 'يُحسب بعد اختيار المحافظة' : 'Calculated after city selection')
                                                 : shippingFee > 0 ? `${shippingFee.toFixed(2)} ${lang === 'ar' ? 'ج.م' : 'EGP'}` : (lang === 'ar' ? 'مجاني' : 'Free')}
                                         </span>
                                    </div>
                                    <div className="h-px bg-muted my-1" />
                                     <div className="flex justify-between font-black text-base">
                                         <span className="text-foreground/80">{paymentMethod === 'CASH_ON_DELIVERY' && paymentType === 'FULL' ? (lang === 'ar' ? 'المستحق عند الاستلام' : 'Due on Delivery') : (lang === 'ar' ? 'المدفوع الآن' : 'Pay Now')}</span>
                                         <span className="text-[#0066FF]">{paidAmount.toFixed(2)} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                                     </div>
                                    {paymentType === "DEPOSIT" && (
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground">{lang === 'ar' ? 'على الاستلام' : 'On Delivery'}</span>
                                            <span className="text-yellow-400 font-bold">{remainingAmount.toFixed(2)} {t("common.currency")}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-center gap-2 text-xs text-muted-foreground/80 pt-2">
                                    <ShieldCheck className="w-4 h-4 text-green-500 shrink-0" />
                                    {lang === 'ar' ? 'طلبك محمي وآمن' : 'Your order is safe & secure'}
                                </div>
                            </div>

                            {/* Payment Instructions Box */}
                            <AnimatePresence>
                                {needsTransferDetails && (
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                                        className="rounded-3xl bg-[#0066FF]/5 border border-[#0066FF]/20 p-6 space-y-4"
                                    >
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className="w-10 h-10 rounded-xl bg-[#0066FF] flex items-center justify-center shadow-lg shadow-[#0066FF]/20">
                                                <Smartphone className="w-5 h-5 text-foreground" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm font-black text-foreground uppercase tracking-wider">
                                                    {lang === 'ar' ? 'بيانات التحويل' : 'Transfer Details'}
                                                </h3>
                                                <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">
                                                    {paymentMethod === 'EWALLET' ? (lang === 'ar' ? 'محفظة إلكترونية' : 'E-Wallet Transfer') : 'InstaPay Transfer'}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-4">
                                            <div className="bg-card/80 rounded-2xl p-4 border border-border group relative overflow-hidden">
                                                <div className="absolute inset-0 bg-linear-to-r from-[#0066FF]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                                                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-2">{lang === 'ar' ? 'رقم التحويل' : 'Transfer Number'}</p>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xl font-black text-foreground tracking-tighter">+20 10 61441530</span>
                                                    <button
                                                        type="button"
                                                        aria-label={lang === 'ar' ? 'نسخ رقم التحويل' : 'Copy transfer number'}
                                                        onClick={() => {
                                                            navigator.clipboard.writeText("01061441530");
                                                            toast.success(lang === 'ar' ? 'تم نسخ الرقم!' : 'Number copied!');
                                                        }}
                                                        className="p-2 rounded-lg bg-secondary hover:bg-primary hover:text-primary-foreground transition-all text-muted-foreground"
                                                    >
                                                        <Copy className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="flex gap-3 items-start p-3 bg-yellow-500/5 border border-yellow-500/10 rounded-2xl">
                                                <Info className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5" />
                                                <p className="text-[11px] font-bold text-muted-foreground leading-relaxed">
                                                    {lang === 'ar' 
                                                        ? 'بعد التحويل، يرجى كتابة رقم الهاتف الذي قمت بالتحويل منه ورقم العملية في خانة (Transfer Details) المجاورة لتأكيد طلبك.' 
                                                        : 'After transfer, please add the sender phone number and transaction ID in the Transfer Details section to confirm your order.'
                                                    }
                                                </p>
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default function CheckoutPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-background flex items-center justify-center">
                <Loader2 className="w-10 h-10 animate-spin text-[#0066FF]" />
            </div>
        }>
            <CheckoutContent />
        </Suspense>
    )
}
