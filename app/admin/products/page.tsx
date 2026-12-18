"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "motion/react"
import { Plus, Search, Filter, Edit, Trash2, Package, X, Loader2, Truck, MapPin, DollarSign, CheckSquare, Square, ChevronDown, Globe, Eye, EyeOff, Star, Share2, Heart, List, ShoppingBag, BarChart3, TrendingUp, Banknote, Tags } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Button } from "@/components/ui/actions/button"
import { toast } from "sonner"
import { ConfirmDialog } from "@/components/feedback/confirm-dialog"
import Link from "next/link"
import { Save } from "lucide-react"
import { adminFetch, ensureArray, toastAdminError, parseJsonStringArray } from "@/lib/shared/admin-fetch"
import { AdminPagination, type PaginatedList } from "@/components/feedback/admin-pagination"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { Textarea } from "@/components/ui/forms/textarea"
import { currencyLabel } from "@/lib/shared/admin-labels"

// ─── Egyptian Governorates (default seed) ───────────────────────────────────
const EG_GOVERNORATES = [
    { name: "cairo",           nameAr: "القاهرة",         nameEn: "Cairo",            price: 0 },
    { name: "giza",            nameAr: "الجيزة",          nameEn: "Giza",             price: 0 },
    { name: "alexandria",      nameAr: "الإسكندرية",      nameEn: "Alexandria",       price: 0 },
    { name: "qalyubia",        nameAr: "القليوبية",       nameEn: "Qalyubia",         price: 0 },
    { name: "sharqia",         nameAr: "الشرقية",         nameEn: "Sharqia",          price: 0 },
    { name: "dakahlia",        nameAr: "الدقهلية",        nameEn: "Dakahlia",         price: 0 },
    { name: "gharbia",         nameAr: "الغربية",         nameEn: "Gharbia",          price: 0 },
    { name: "menofia",         nameAr: "المنوفية",        nameEn: "Menofia",          price: 0 },
    { name: "beheira",         nameAr: "البحيرة",         nameEn: "Beheira",          price: 0 },
    { name: "kafr_elsheikh",   nameAr: "كفر الشيخ",       nameEn: "Kafr El-Sheikh",   price: 0 },
    { name: "ismailia",        nameAr: "الإسماعيلية",     nameEn: "Ismailia",         price: 0 },
    { name: "port_said",       nameAr: "بورسعيد",         nameEn: "Port Said",        price: 0 },
    { name: "suez",            nameAr: "السويس",          nameEn: "Suez",             price: 0 },
    { name: "damietta",        nameAr: "دمياط",           nameEn: "Damietta",         price: 0 },
    { name: "fayoum",          nameAr: "الفيوم",          nameEn: "Fayoum",           price: 0 },
    { name: "beni_suef",       nameAr: "بني سويف",        nameEn: "Beni Suef",        price: 0 },
    { name: "minya",           nameAr: "المنيا",          nameEn: "Minya",            price: 0 },
    { name: "asyut",           nameAr: "أسيوط",           nameEn: "Asyut",            price: 0 },
    { name: "sohag",           nameAr: "سوهاج",           nameEn: "Sohag",            price: 0 },
    { name: "qena",            nameAr: "قنا",             nameEn: "Qena",             price: 0 },
    { name: "luxor",           nameAr: "الأقصر",          nameEn: "Luxor",            price: 0 },
    { name: "aswan",           nameAr: "أسوان",           nameEn: "Aswan",            price: 0 },
    // ── البحر الأحمر (المحافظة + المدن السياحية) ──
    { name: "red_sea",         nameAr: "البحر الأحمر",    nameEn: "Red Sea",          price: 0 },
    { name: "hurghada",        nameAr: "الغردقة",         nameEn: "Hurghada",         price: 0 },
    { name: "el_gouna",        nameAr: "الجونة",          nameEn: "El Gouna",         price: 0 },
    { name: "safaga",          nameAr: "سفاجا",           nameEn: "Safaga",           price: 0 },
    { name: "marsa_alam",      nameAr: "مرسى علم",        nameEn: "Marsa Alam",       price: 0 },
    { name: "el_quseir",       nameAr: "القصير",          nameEn: "El Quseir",        price: 0 },
    // ── جنوب سيناء ──
    { name: "south_sinai",     nameAr: "جنوب سيناء",      nameEn: "South Sinai",      price: 0 },
    { name: "sharm_el_sheikh", nameAr: "شرم الشيخ",       nameEn: "Sharm El-Sheikh",  price: 0 },
    { name: "dahab",           nameAr: "دهب",             nameEn: "Dahab",            price: 0 },
    { name: "nuweiba",         nameAr: "نويبع",           nameEn: "Nuweiba",          price: 0 },
    { name: "taba",            nameAr: "طابا",            nameEn: "Taba",             price: 0 },
    // ── باقي المحافظات ──
    { name: "north_sinai",     nameAr: "شمال سيناء",      nameEn: "North Sinai",      price: 0 },
    { name: "matrouh",         nameAr: "مطروح",           nameEn: "Matrouh",          price: 0 },
    { name: "new_valley",      nameAr: "الوادي الجديد",   nameEn: "New Valley",       price: 0 },
]

// ─── Zone picker component inside product form ────────────────────────────────
function ZonePicker({ selected, onChange, allZones }: { selected: string[], onChange: (ids: string[]) => void, allZones: any[] }) {
    const { lang } = useLanguage()
    const [open, setOpen] = useState(false)
    const toggle = (name: string) => {
        onChange(selected.includes(name) ? selected.filter(s => s !== name) : [...selected, name])
    }

    return (
        <div className="relative">
            <Button variant="bare"
                type="button"
                onClick={() => setOpen(o => !o)}
                className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 text-start flex items-center justify-between focus:border-[#0066FF] outline-none transition-all"
            >
                <span className="text-sm">
                    {selected.length === 0
                        ? <span className="text-muted-foreground">{lang === 'ar' ? 'كل المحافظات (شحن لكل مكان)' : 'All Governorates (Ship Everywhere)'}</span>
                        : <span className="text-foreground font-bold">{selected.length} {lang === 'ar' ? 'محافظة محددة' : 'Zones Selected'}</span>}
                </span>
                <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
            </Button>

            {open && (
                <div className="absolute top-full mt-2 left-0 right-0 z-50 bg-popover border border-border rounded-2xl shadow-none overflow-hidden">
                    {/* Select All / Clear */}
                    <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
                        <Button variant="bare" type="button" onClick={() => onChange(allZones.map(z => z.name))}
                            className="text-xs font-bold text-[#0066FF] hover:underline">
                            {lang === 'ar' ? 'تحديد الكل' : 'Select All'}
                        </Button>
                        <span className="text-xs text-muted-foreground/60">{selected.length} / {allZones.length}</span>
                        <Button variant="bare" type="button" onClick={() => onChange([])}
                            className="text-xs font-bold text-red-400 hover:underline">
                            {lang === 'ar' ? 'مسح الكل' : 'Clear All'}
                        </Button>
                    </div>
                    {/* Grid of zones */}
                    <div className="max-h-64 overflow-y-auto p-3 grid grid-cols-2 gap-1.5">
                        {allZones.map(z => {
                            const isSelected = selected.includes(z.name)
                            return (
                                <Button variant="bare"
                                    key={z.name}
                                    type="button"
                                    onClick={() => toggle(z.name)}
                                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-all text-start ${isSelected ? 'bg-[#0066FF]/10 text-[#0066FF] border border-[#0066FF]/30' : 'text-muted-foreground hover:bg-accent/50 border border-transparent'}`}
                                >
                                    {isSelected
                                        ? <CheckSquare className="w-4 h-4 shrink-0" />
                                        : <Square className="w-4 h-4 shrink-0 text-muted-foreground/40" />}
                                    <div className="min-w-0">
                                        <p className="font-bold truncate">{lang === 'ar' ? z.nameAr : z.nameEn || z.name}</p>
                                        {z.price > 0 && <p className="text-[10px] text-muted-foreground">{z.price} {lang === 'ar' ? 'ج.م' : 'EGP'}</p>}
                                    </div>
                                </Button>
                            )
                        })}
                    </div>
                    <div className="px-4 py-3 border-t border-border bg-muted/20">
                        <Button variant="bare" type="button" onClick={() => setOpen(false)}
                            className="nexit-primary w-full">
                            {lang === 'ar' ? 'تم ✓' : 'Done ✓'}
                        </Button>
                    </div>
                </div>
            )}
        </div>
    )
}

// ─── Shipping Modal ────────────────────────────────────────────────────────────
function ShippingModal({ onClose }: { onClose: () => void }) {
    const { lang } = useLanguage()
    const [zones, setZones] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [editId, setEditId] = useState<string | null>(null)
    const [editPrice, setEditPrice] = useState("")
    const [editActive, setEditActive] = useState(true)
    const [seeding, setSeeding] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean, id: string | null }>({ isOpen: false, id: null })

    const fetchZones = async () => {
        try {
            const result = await adminFetch<unknown[]>("/api/admin/shipping")
            if (!result.ok) {
                setZones([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل مناطق الشحن" : "Failed to load shipping zones")
                return
            }
            setZones(ensureArray(result.data))
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchZones() }, [])

    const handleSeed = async () => {
        setSeeding(true)
        let added = 0
        let failed = 0
        let firstError: string | null = null
        try {
            for (const g of EG_GOVERNORATES) {
                // skip if already exists
                if (zones.find(z => z.name === g.name)) continue
                const result = await adminFetch("/api/admin/shipping", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(g)
                })
                if (result.ok) {
                    added++
                } else {
                    failed++
                    if (!firstError) firstError = result.error
                }
            }
            await fetchZones()
            if (failed > 0) {
                toastAdminError(
                    firstError,
                    lang === 'ar'
                        ? `تمت إضافة ${added} محافظة، وفشلت إضافة ${failed} محافظة`
                        : `Added ${added} governorates, ${failed} failed`
                )
            } else if (added > 0) {
                toast.success(lang === 'ar' ? "تم إضافة جميع المحافظات!" : "All governorates added!")
            } else {
                toast.success(lang === 'ar' ? "جميع المحافظات موجودة بالفعل" : "All governorates already exist")
            }
        } finally {
            setSeeding(false)
        }
    }

    const handleSaveZone = async (zoneId: string) => {
        const result = await adminFetch("/api/admin/shipping", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: zoneId, price: parseFloat(editPrice), isActive: editActive })
        })
        if (!result.ok) {
            toastAdminError(result.error, lang === 'ar' ? "فشل حفظ منطقة الشحن" : "Failed to save shipping zone")
            return
        }
        toast.success(lang === 'ar' ? "تم الحفظ" : "Saved")
        setEditId(null)
        fetchZones()
    }

    const handleDelete = async (zoneId: string) => {
        const result = await adminFetch(`/api/admin/shipping?id=${zoneId}`, { method: "DELETE" })
        if (!result.ok) {
            toastAdminError(result.error, lang === 'ar' ? "فشل حذف منطقة الشحن" : "Failed to delete shipping zone")
            return
        }
        await fetchZones()
        toast.success(lang === 'ar' ? "تم الحذف" : "Deleted")
        setConfirmDelete({ isOpen: false, id: null })
    }

    return (
        <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-6 backdrop-blur-xl bg-black/80">
            <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-3xl bg-popover border border-border rounded-4xl shadow-none overflow-hidden max-h-[90vh] flex flex-col"
            >
                {/* Header */}
                <div className="p-6 border-b border-border flex items-center justify-between bg-muted/30 shrink-0">
                    <div>
                        <h2 className="text-xl font-bold flex items-center gap-2">
                            <Truck className="w-5 h-5 text-[#0066FF]" /> {lang === 'ar' ? 'إدارة مناطق الشحن' : 'Shipping Management'}
                        </h2>
                        <p className="text-xs text-muted-foreground mt-1">{lang === 'ar' ? 'حدد سعر الشحن لكل محافظة' : 'Set shipping price for each governorate'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                        {zones.length < EG_GOVERNORATES.length && (
                            <Button variant="bare"
                                onClick={handleSeed}
                                disabled={seeding}
                                className="text-xs font-bold px-4 py-2 rounded-xl bg-[#0066FF]/10 text-[#0066FF] border border-[#0066FF]/20 hover:bg-[#0066FF]/20 transition-all flex items-center gap-2"
                            >
                                {seeding ? <Loader2 className="w-3 h-3 animate-spin" /> : <Globe className="w-3 h-3" />}
                                {lang === 'ar' ? 'إضافة كل محافظات مصر' : 'Add All Egypt Zones'}
                            </Button>
                        )}
                        <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" onClick={onClose} className="p-2 hover:bg-accent/50 rounded-xl transition-all">
                            <X className="w-5 h-5" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                <div className="overflow-y-auto flex-1 p-6">
                    {loading ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-[#0066FF]" />
                        </div>
                    ) : zones.length === 0 ? (
                        <div className="text-center py-20">
                            <MapPin className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
                            <p className="text-muted-foreground mb-4">{lang === 'ar' ? 'لا توجد مناطق شحن. أضف محافظات مصر بضغطة واحدة!' : 'No shipping zones found. Add Egypt governorates with one click!'}</p>
                            <Button variant="bare"
                                onClick={handleSeed}
                                disabled={seeding}
                                className="nexit-primary flex"
                            >
                                {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                                {lang === 'ar' ? 'إضافة 27 محافظة دفعة واحدة' : 'Add 27 Zones At Once'}
                            </Button>
                        </div>
                    ) : (
                        <div className="grid sm:grid-cols-2 gap-3">
                            {zones.map(z => (
                                <div key={z.id} className={`p-4 rounded-2xl border transition-all ${z.isActive ? 'bg-muted border-border/50' : 'bg-card border-border opacity-50'}`}>
                                    {editId === z.id ? (
                                        <div className="space-y-3">
                                            <p className="font-bold text-foreground text-sm">{lang === 'ar' ? z.nameAr : z.nameEn}, {lang === 'ar' ? z.nameEn : z.nameAr}</p>
                                            <div className="flex items-center gap-3">
                                                <div className="relative flex-1">
                                                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                                    <Input aria-label={lang === 'ar' ? "سعر الشحن (ج.م)" : "Shipping Price (EGP)"} variant="bare"
                                                        type="number"
                                                        value={editPrice}
                                                        onChange={e => setEditPrice(e.target.value)}
                                                        placeholder={lang === 'ar' ? "سعر الشحن (ج.م)" : "Shipping Price (EGP)"}
                                                        className="w-full bg-muted border border-border rounded-xl py-2 pl-9 pr-3 text-sm text-foreground focus:border-[#0066FF] outline-none"
                                                    />
                                                </div>
                                                <Label variant="bare" htmlFor="products-field-1" className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                                                    <Input variant="bare" id="products-field-1"
                                                        type="checkbox"
                                                        checked={editActive}
                                                        onChange={e => setEditActive(e.target.checked)}
                                                        className="w-4 h-4 accent-[#0066FF]"
                                                    />
                                                    {lang === 'ar' ? 'نشط' : 'Active'}
                                                </Label>
                                            </div>
                                            <div className="flex gap-2">
                                                <Button variant="bare" onClick={() => handleSaveZone(z.id)}
                                                    className="nexit-primary nexit-primary-sm flex-1">
                                                    {lang === 'ar' ? 'حفظ' : 'Save'}
                                                </Button>
                                                <Button variant="bare" onClick={() => setEditId(null)}
                                                    className="flex-1 py-2 rounded-xl bg-muted text-muted-foreground text-xs hover:text-foreground">
                                                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="font-bold text-foreground text-sm">{lang === 'ar' ? z.nameAr : z.nameEn}</p>
                                                <p className="text-xs text-muted-foreground">{lang === 'ar' ? z.nameEn : z.nameAr}</p>
                                                <p className={`text-sm font-black mt-1 ${z.price > 0 ? 'text-[#0066FF]' : 'text-green-400'}`}>
                                                    {z.price > 0 ? `${z.price} ${lang === 'ar' ? 'ج.م' : 'EGP'}` : (lang === 'ar' ? 'مجاني' : 'Free')}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button aria-label={lang === 'ar' ? "تعديل" : "Edit"} variant="bare"
                                                    onClick={() => { setEditId(z.id); setEditPrice(z.price.toString()); setEditActive(z.isActive) }}
                                                    className="p-2 rounded-xl bg-muted border border-border text-muted-foreground hover:text-foreground hover:bg-zinc-700 transition-all"
                                                >
                                                    <Edit className="w-3.5 h-3.5" />
                                                </Button>
                                                <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare"
                                                    onClick={() => setConfirmDelete({ isOpen: true, id: z.id })}
                                                    className="p-2 rounded-xl bg-muted border border-border text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-all"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <ConfirmDialog
                    isOpen={confirmDelete.isOpen}
                    title={lang === 'ar' ? 'حذف المنطقة؟' : 'Delete Zone?'}
                    message={lang === 'ar' ? 'هل أنت متأكد من رغبتك في حذف منطقة الشحن هذه؟' : 'Are you sure you want to delete this shipping zone?'}
                    confirmText={lang === 'ar' ? 'حذف' : 'Delete'}
                    cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    onConfirm={() => confirmDelete.id && handleDelete(confirmDelete.id)}
                    onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
                />
            </motion.div>
        </div>
    )
}

function ProductDetailModal({ product: initialProduct, onClose, lang }: { product: any, onClose: () => void, lang: string }) {
    const [product, setProduct] = useState(initialProduct)
    const [loading, setLoading] = useState(true)
    const [activeImage, setActiveImage] = useState(initialProduct.image)

    useEffect(() => {
        const fetchLiveDetails = async () => {
            try {
                const result = await adminFetch<any>(`/api/products/${initialProduct.id}`)
                if (!result.ok || !result.data) {
                    toastAdminError(result.error, lang === 'ar' ? "فشل تحميل تفاصيل المنتج" : "Failed to load product details")
                    return
                }
                setProduct(result.data)
                setActiveImage((current: string) => current === initialProduct.image ? result.data.image : current)
            } finally {
                setLoading(false)
            }
        }
        fetchLiveDetails()
    }, [initialProduct.id])

    const gallery = product.gallery ? product.gallery.split(',').map((s: string) => s.trim()).filter(Boolean) : []
    const allImages = [product.image, ...gallery].filter(Boolean)

    return (
        <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-6 backdrop-blur-xl bg-black/80">
            <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-5xl bg-popover border border-border rounded-[2.5rem] shadow-none overflow-hidden max-h-[90vh] flex flex-col"
            >
                {/* Header */}
                <div className="p-6 border-b border-border flex items-center justify-between bg-muted/30 shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-[#0066FF]/10 flex items-center justify-center border border-[#0066FF]/20">
                            <BarChart3 className="w-6 h-6 text-[#0066FF]" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black">{lang === 'ar' ? 'تفاصيل المنتج والتحليلات' : 'Product Insights & Details'}</h2>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">{product.category} • ID: {product.id}</p>
                            {loading && <p className="text-[10px] text-[#0066FF] font-bold mt-1" role="status">{lang === 'ar' ? 'جاري تحميل التفاصيل المباشرة...' : 'Loading live details...'}</p>}
                        </div>
                    </div>
                    <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" onClick={onClose} className="p-3 hover:bg-accent/50 rounded-2xl transition-all">
                        <X className="w-6 h-6" />
                    </Button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-8">
                    <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
                        {/* Left: Images & Gallery */}
                        <div className="space-y-6">
                            <div className="aspect-4/3 rounded-3xl bg-secondary border border-border overflow-hidden group relative">
                                <img src={activeImage} alt={product.name || ""} onError={(e) => { e.currentTarget.src = "/placeholder.svg" }} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                                {product.tag && (
                                    <div className="absolute top-4 end-4 px-4 py-2 bg-black/60 backdrop-blur-md rounded-xl border border-border text-[10px] font-black uppercase tracking-widest text-[#0066FF]">
                                        {product.tag}
                                    </div>
                                )}
                            </div>
                            
                            {allImages.length > 1 && (
                                <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
                                    {allImages.map((img, i) => (
                                        <Button variant="bare" 
                                            key={i} 
                                            onClick={() => setActiveImage(img)}
                                            className={`w-20 h-20 rounded-2xl border-2 transition-all shrink-0 overflow-hidden ${activeImage === img ? 'border-[#0066FF] scale-105 shadow-lg shadow-[#0066FF]/20' : 'border-border/60 opacity-50 hover:opacity-100'}`}
                                        >
                                            <img src={img} alt={product.name || ""} onError={(e) => { e.currentTarget.src = "/placeholder.svg" }} className="w-full h-full object-cover" />
                                        </Button>
                                    ))}
                                </div>
                            )}

                            {/* Stats Grid */}
                            <div className="grid grid-cols-3 gap-4 pt-4">
                                <div className="p-5 rounded-3xl bg-muted/30 border border-border flex flex-col items-center justify-center text-center group hover:border-[#0066FF]/30 transition-all">
                                    <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center mb-3">
                                        <Eye className="w-5 h-5 text-orange-500" />
                                    </div>
                                    <p className="text-2xl font-black text-foreground">{product.views || 0}</p>
                                    <p className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1">{lang === 'ar' ? 'مشاهدة' : 'Views'}</p>
                                </div>
                                <div className="p-5 rounded-3xl bg-muted/30 border border-border flex flex-col items-center justify-center text-center group hover:border-[#0066FF]/30 transition-all">
                                    <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center mb-3">
                                        <Share2 className="w-5 h-5 text-blue-500" />
                                    </div>
                                    <p className="text-2xl font-black text-foreground">{product.shares || 0}</p>
                                    <p className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1">{lang === 'ar' ? 'مشاركة' : 'Shares'}</p>
                                </div>
                                <div className="p-5 rounded-3xl bg-muted/30 border border-border flex flex-col items-center justify-center text-center group hover:border-[#0066FF]/30 transition-all">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center mb-3">
                                        <ShoppingBag className="w-5 h-5 text-emerald-500" />
                                    </div>
                                    <p className="text-2xl font-black text-foreground">{product.salesCount || 0}</p>
                                    <p className="text-[9px] text-muted-foreground uppercase tracking-widest mt-1">{lang === 'ar' ? 'طلب مستلم' : 'Delivered orders'}</p>
                                </div>
                            </div>
                        </div>

                        {/* Right: Info & Deeper Analytics */}
                        <div className="space-y-8">
                            <div>
                                <h3 className="text-3xl font-black text-foreground mb-2">{lang === 'ar' ? product.nameAr || product.name : product.name}</h3>
                                <div className="flex items-center gap-4">
                                    <p className="text-2xl font-black text-[#0066FF]">{product.discountPrice || product.price} {currencyLabel(lang)}</p>
                                    {product.discountPrice && <p className="text-lg text-muted-foreground/60 line-through">{product.price} {currencyLabel(lang)}</p>}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 rounded-2xl bg-muted/20 border border-border">
                                    <div className="flex items-center gap-3 mb-2">
                                        <TrendingUp className="w-4 h-4 text-emerald-500" />
                                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'إجمالي المبيعات' : 'Total Units Sold'}</p>
                                    </div>
                                    <p className="text-xl font-black">{product.totalUnitsSold || 0} {lang === 'ar' ? 'قطعة' : 'Units'}</p>
                                </div>
                                <div className="p-4 rounded-2xl bg-muted/20 border border-border">
                                    <div className="flex items-center gap-3 mb-2">
                                        <Package className="w-4 h-4 text-orange-500" />
                                        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'المخزون المتوفر' : 'Current Stock'}</p>
                                    </div>
                                    <p className="text-xl font-black">{product.stock} {lang === 'ar' ? 'وحدة' : 'Units'}</p>
                                </div>
                                <div className="p-4 rounded-2xl bg-[#0066FF]/10 border border-[#0066FF]/20 col-span-2">
                                    <div className="flex items-center gap-3 mb-2">
                                        <Banknote className="w-4 h-4 text-[#0066FF]" />
                                        <p className="text-[10px] font-black text-[#0066FF] uppercase tracking-widest">{lang === 'ar' ? 'الإيراد المحصل (ج.م)' : 'Collected revenue (EGP)'}</p>
                                    </div>
                                    <p className="text-2xl font-black text-foreground">{product.revenue || 0} <span className="text-xs text-muted-foreground">{currencyLabel(lang)}</span></p>
                                    <p className="text-[9px] text-muted-foreground mt-1 italic">{lang === 'ar' ? '* من الطلبات المستلمة، بنسبة المدفوع فعليا' : '* Delivered orders, in proportion to amount actually paid'}</p>
                                </div>
                            </div>

                            {/* Retention & Interest */}
                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-widest flex items-center gap-2">
                                    <TrendingUp className="w-3 h-3" /> User Interest Tracking
                                </h4>
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="p-4 rounded-2xl bg-secondary border border-border flex flex-col items-center">
                                        <Heart className="w-5 h-5 text-red-500 mb-2" />
                                        <p className="text-lg font-black">{product.favoriteCount || 0}</p>
                                        <p className="text-[8px] text-muted-foreground/60 uppercase">{lang === 'ar' ? 'مفضلة' : 'Favorites'}</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-secondary border border-border flex flex-col items-center">
                                        <List className="w-5 h-5 text-purple-500 mb-2" />
                                        <p className="text-lg font-black">{product.wishlistCount || 0}</p>
                                        <p className="text-[8px] text-muted-foreground/60 uppercase">{lang === 'ar' ? 'قائمة الأمنيات' : 'Wishlist'}</p>
                                    </div>
                                    <div className="p-4 rounded-2xl bg-secondary border border-border flex flex-col items-center">
                                        <Star className="w-5 h-5 text-yellow-500 mb-2" />
                                        <p className="text-lg font-black">{product.reviewCount || 0}</p>
                                        <p className="text-[8px] text-muted-foreground/60 uppercase">{lang === 'ar' ? 'تقييم' : 'Reviews'}</p>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <h4 className="text-[10px] font-black text-muted-foreground/60 uppercase tracking-widest">{lang === 'ar' ? 'وصف المنتج' : 'Description'}</h4>
                                <div className={`p-6 rounded-3xl bg-muted/30 border border-border text-sm text-muted-foreground/70 leading-relaxed max-h-[200px] overflow-y-auto ${lang === 'ar' ? 'text-end' : 'text-start'}`}>
                                    {lang === 'ar' ? product.descriptionAr || product.description : product.description}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-6 border-t border-border bg-muted/30 flex justify-end shrink-0">
                    <Button variant="secondary" onClick={onClose} className="px-8 h-12 rounded-2xl bg-muted text-foreground font-bold hover:bg-muted/80">
                        {lang === 'ar' ? 'إغلاق' : 'Close'}
                    </Button>
                </div>
            </motion.div>
        </div>
    )
}

function CategoriesModal({ onClose }: { onClose: () => void }) {
    const { lang } = useLanguage()
    const [categories, setCategories] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [editId, setEditId] = useState<string | null>(null)
    const [formData, setFormData] = useState({ name: "", nameAr: "", nameEn: "" })
    const [isAddOpen, setIsAddOpen] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean, id: string | null }>({ isOpen: false, id: null })

    const fetchCategories = async () => {
        try {
            const result = await adminFetch<unknown[]>("/api/admin/categories")
            if (!result.ok) {
                setCategories([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل الفئات" : "Failed to load categories")
                return
            }
            setCategories(ensureArray(result.data))
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchCategories() }, [])

    const handleSave = async () => {
        if (!formData.name || !formData.nameAr || !formData.nameEn) {
            toast.error(lang === 'ar' ? 'يرجى ملء جميع الحقول' : 'Please fill all fields')
            return
        }
        const method = editId ? "PUT" : "POST"
        const payload = editId ? { id: editId, ...formData } : formData
        const result = await adminFetch("/api/admin/categories", {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        })
        if (!result.ok) {
            toastAdminError(result.error, lang === 'ar' ? 'فشل حفظ الفئة' : 'Failed to save category')
            return
        }
        toast.success(lang === 'ar' ? 'تم الحفظ' : 'Saved')
        setEditId(null)
        setIsAddOpen(false)
        setFormData({ name: "", nameAr: "", nameEn: "" })
        fetchCategories()
    }

    const handleDelete = async (id: string) => {
        const result = await adminFetch(`/api/admin/categories?id=${id}`, { method: "DELETE" })
        if (!result.ok) {
            toastAdminError(result.error, lang === 'ar' ? "فشل حذف الفئة" : "Failed to delete category")
            return
        }
        await fetchCategories()
        toast.success(lang === 'ar' ? "تم الحذف" : "Deleted")
        setConfirmDelete({ isOpen: false, id: null })
    }

    return (
        <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-6 backdrop-blur-xl bg-black/80">
            <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="w-full max-w-2xl bg-popover border border-border rounded-4xl shadow-none overflow-hidden max-h-[90vh] flex flex-col"
            >
                {/* Header */}
                <div className="p-6 border-b border-border flex items-center justify-between bg-muted/30 shrink-0">
                    <div>
                        <h2 className="text-xl font-bold flex items-center gap-2">
                            <Tags className="w-5 h-5 text-purple-500" /> {lang === 'ar' ? 'إدارة الفئات' : 'Categories Management'}
                        </h2>
                        <p className="text-xs text-muted-foreground mt-1">{lang === 'ar' ? 'أضف أو عدل فئات المنتجات في المتجر' : 'Add or edit product categories'}</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button aria-label={lang === 'ar' ? "إضافة فئة" : "Add category"} variant="bare"
                            onClick={() => { setIsAddOpen(true); setEditId(null); setFormData({ name: "", nameAr: "", nameEn: "" }) }}
                            className="bg-[#0066FF] text-white p-2 rounded-xl text-sm font-bold hover:bg-blue-600 transition-all shadow-lg flex items-center gap-2"
                        >
                            <Plus className="w-5 h-5" />
                        </Button>
                        <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" onClick={onClose} className="p-2 hover:bg-accent/50 rounded-xl transition-all">
                            <X className="w-5 h-5" />
                        </Button>
                    </div>
                </div>

                {/* Content */}
                <div className="overflow-y-auto flex-1 p-6">
                    {(isAddOpen || editId) && (
                        <div className="mb-6 p-4 rounded-2xl bg-muted/30 border border-border space-y-4">
                            <h3 className="text-sm font-bold">{editId ? (lang === 'ar' ? 'تعديل قائمة' : 'Edit Category') : (lang === 'ar' ? 'إضافة قائمة جديدة' : 'Add New Category')}</h3>
                            <div className="space-y-3">
                                <div>
                                    <Label variant="bare" htmlFor="products-field-2" className="text-xs text-muted-foreground mb-1 block">{lang === 'ar' ? 'المعرف (مثال: workstations)' : 'Slug (e.g. workstations)'}</Label>
                                    <Input variant="bare" id="products-field-2" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full bg-popover border border-border rounded-xl py-2 px-3 text-sm focus:border-[#0066FF] outline-none" />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <Label variant="bare" htmlFor="products-field-3" className="text-xs text-muted-foreground mb-1 block">{lang === 'ar' ? 'الاسم (إنجليزي)' : 'Name (EN)'}</Label>
                                        <Input variant="bare" id="products-field-3" value={formData.nameEn} onChange={e => setFormData({ ...formData, nameEn: e.target.value })} className="w-full bg-popover border border-border rounded-xl py-2 px-3 text-sm focus:border-[#0066FF] outline-none" />
                                    </div>
                                    <div>
                                        <Label variant="bare" htmlFor="products-field-4" className="text-xs text-muted-foreground mb-1 block">الاسم (AR)</Label>
                                        <Input variant="bare" id="products-field-4" value={formData.nameAr} onChange={e => setFormData({ ...formData, nameAr: e.target.value })} className="w-full bg-popover border border-border rounded-xl py-2 px-3 text-sm focus:border-[#0066FF] outline-none text-end" />
                                    </div>
                                </div>
                                <div className="flex gap-2 pt-2">
                                    <Button variant="bare" onClick={handleSave} className="nexit-primary nexit-primary-sm flex-1">
                                        {lang === 'ar' ? 'حفظ' : 'Save'}
                                    </Button>
                                    <Button variant="bare" onClick={() => { setIsAddOpen(false); setEditId(null) }} className="flex-1 py-2 rounded-xl bg-muted text-muted-foreground/70 text-xs hover:text-foreground">
                                        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}

                    {loading ? (
                        <div className="flex justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-[#0066FF]" />
                        </div>
                    ) : categories.length === 0 && !isAddOpen ? (
                        <div className="text-center py-20">
                            <Tags className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
                            <p className="text-muted-foreground">{lang === 'ar' ? 'لا توجد فئات حالياً.' : 'No categories found.'}</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {categories.map(c => (
                                <div key={c.id} className="flex items-center justify-between p-4 rounded-2xl bg-secondary border border-border">
                                    <div>
                                        <p className="font-bold text-foreground text-sm">{lang === 'ar' ? c.nameAr : c.nameEn}</p>
                                        <p className="text-xs text-muted-foreground font-mono mt-1">/{c.name}</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button aria-label={lang === 'ar' ? "تعديل" : "Edit"} variant="bare" onClick={() => { setEditId(c.id); setFormData({ name: c.name, nameAr: c.nameAr, nameEn: c.nameEn }); setIsAddOpen(false); }} className="p-2 rounded-xl bg-muted border border-border text-muted-foreground hover:text-foreground hover:bg-zinc-700 transition-all">
                                            <Edit className="w-3.5 h-3.5" />
                                        </Button>
                                        <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare" onClick={() => setConfirmDelete({ isOpen: true, id: c.id })} className="p-2 rounded-xl bg-muted border border-border text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-all">
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <ConfirmDialog
                    isOpen={confirmDelete.isOpen}
                    title={lang === 'ar' ? 'حذف الفئة؟' : 'Delete Category?'}
                    message={lang === 'ar' ? 'هل أنت متأكد من رغبتك في حذف هذه الفئة؟' : 'Are you sure you want to delete this category?'}
                    confirmText={lang === 'ar' ? 'حذف' : 'Delete'}
                    cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    onConfirm={() => confirmDelete.id && handleDelete(confirmDelete.id)}
                    onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
                />
            </motion.div>
        </div>
    )
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function AdminProducts() {
    const { lang } = useLanguage()
    const [products, setProducts] = useState([])
    const [isLoading, setIsLoading] = useState(true)
    const [isAddModalOpen, setIsAddModalOpen] = useState(false)
    const [isCategoriesOpen, setIsCategoriesOpen] = useState(false)
    const [isShippingOpen, setIsShippingOpen] = useState(false)
    const [categories, setCategories] = useState<any[]>([])
    const [editingProduct, setEditingProduct] = useState<any>(null)
    const [viewingProduct, setViewingProduct] = useState<any>(null)
    const [allZones, setAllZones] = useState<any[]>([])
    const [selectedZones, setSelectedZones] = useState<string[]>([])
    const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean, id: string | null }>({ isOpen: false, id: null })
    const [searchTerm, setSearchTerm] = useState("")
    const [selectedCategory, setSelectedCategory] = useState("all")
    const [page, setPage] = useState(1)
    const [total, setTotal] = useState(0)
    const [totalPages, setTotalPages] = useState(1)
    const [allCount, setAllCount] = useState(0)

    const [formData, setFormData] = useState({
        name: "", nameAr: "", description: "", descriptionAr: "",
        longDescription: "", longDescriptionAr: "",
        price: "", discountPrice: "", category: "",
        stock: "10", tag: "NEW", image: "", gallery: "",
        active: true
    })

    const fetchZones = async () => {
        const result = await adminFetch<unknown[]>("/api/admin/shipping")
        if (!result.ok) {
            setAllZones([])
            toastAdminError(result.error, lang === 'ar' ? "فشل تحميل مناطق الشحن" : "Failed to load shipping zones")
            return
        }
        setAllZones(ensureArray(result.data))
    }

    useEffect(() => {
        fetchProducts()
        fetchZones()
        fetchCategories()
    }, [])

    const fetchCategories = async () => {
        const result = await adminFetch<unknown[]>("/api/admin/categories")
        if (!result.ok) {
            setCategories([])
            toastAdminError(result.error, lang === 'ar' ? "فشل تحميل الفئات" : "Failed to load categories")
            return
        }
        setCategories(ensureArray(result.data))
    }

    useEffect(() => {
        if (editingProduct) {
            setFormData({
                name: editingProduct.name || "",
                nameAr: editingProduct.nameAr || "",
                description: editingProduct.description || "",
                descriptionAr: editingProduct.descriptionAr || "",
                longDescription: editingProduct.longDescription || "",
                longDescriptionAr: editingProduct.longDescriptionAr || "",
                price: editingProduct.price?.toString() || "",
                discountPrice: editingProduct.discountPrice?.toString() || "",
                category: editingProduct.category || "",
                stock: editingProduct.stock?.toString() || "10",
                tag: editingProduct.tag || "NEW",
                image: editingProduct.image || "",
                gallery: editingProduct.gallery || "",
                active: editingProduct.active ?? true
            })
            setSelectedZones(parseJsonStringArray(editingProduct.shippingZones))
        } else {
            setFormData({ name: "", nameAr: "", description: "", descriptionAr: "", longDescription: "", longDescriptionAr: "", price: "", discountPrice: "", category: "", stock: "10", tag: "NEW", image: "", gallery: "", active: true })
            setSelectedZones([])
        }
    }, [editingProduct])

    useEffect(() => {
        if (!categories.length || editingProduct) return
        setFormData((fd) => {
            const ok = categories.some((c: any) => c.name === fd.category)
            if (ok && fd.category) return fd
            return { ...fd, category: categories[0].name }
        })
    }, [categories, editingProduct])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchProducts()
        }, 300)
        return () => clearTimeout(timer)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, searchTerm, selectedCategory])

    const fetchProducts = async () => {
        try {
            const params = new URLSearchParams({
                page: String(page),
                pageSize: "20",
            })
            if (selectedCategory !== "all") {
                params.set("category", selectedCategory)
            }
            if (searchTerm.trim()) params.set("search", searchTerm.trim())
            const result = await adminFetch<PaginatedList<any>>(
                `/api/admin/products?${params.toString()}`
            )
            if (!result.ok || !result.data) {
                setProducts([])
                setTotal(0)
                setTotalPages(1)
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل المنتجات" : "Failed to load products")
                return
            }
            setProducts(ensureArray(result.data.items))
            setTotal(result.data.total ?? 0)
            setTotalPages(result.data.totalPages ?? 1)
            const summary = result.data.summary as { allCount?: number } | undefined
            setAllCount(summary?.allCount ?? result.data.total ?? 0)
        } finally { setIsLoading(false) }
    }

    const [isSaving, setIsSaving] = useState(false)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (isSaving) return
        setIsSaving(true)
        try {
            const method = editingProduct ? "PUT" : "POST"
            const url = editingProduct ? `/api/products/${editingProduct.id}` : "/api/products"
            const result = await adminFetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...formData,
                    price: parseFloat(formData.price),
                    discountPrice: formData.discountPrice ? parseFloat(formData.discountPrice) : null,
                    stock: parseInt(formData.stock),
                    shippingZones: selectedZones.length > 0 ? JSON.stringify(selectedZones) : null
                })
            })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "خطأ في حفظ المنتج" : "Error saving product")
                return
            }
            {
                toast.success(editingProduct ? (lang === 'ar' ? "تم تحديث المنتج!" : "Product updated!") : (lang === 'ar' ? "تمت إضافة المنتج!" : "Product added!"))
                setIsAddModalOpen(false)
                setEditingProduct(null)
                fetchProducts()
            }
        } catch { toast.error(lang === 'ar' ? "خطأ في حفظ المنتج" : "Error saving product") } finally {
            setIsSaving(false)
        }
    }

    const handleDelete = async (id: string) => {
        try {
            const result = await adminFetch(`/api/products/${id}`, { method: "DELETE" })
            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "خطأ في حذف المنتج" : "Error deleting product")
                return
            }
            {
                toast.success(lang === 'ar' ? "تم الحذف" : "Deleted");
                fetchProducts();
                setConfirmDelete({ isOpen: false, id: null });
            }
        } catch { toast.error(lang === 'ar' ? "خطأ في حذف المنتج" : "Error deleting product") }
    }

    const resolveCategoryLabel = (slug: string) => {
        const c = categories.find((x: any) => x.name === slug)
        if (c) return lang === "ar" ? c.nameAr : c.nameEn
        return slug || "-"
    }

    // Search, category filter, and pagination happen on the server (Phase 3).
    const filteredProducts = products

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'المنتجات' : 'Products Management'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'أضف أو عدل منتجات المتجر.' : 'Add or edit store products.'}</p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-border px-4 py-2 rounded-2xl">
                        <Package className="w-4 h-4 text-[#0066FF]" />
                        <span className="text-sm font-bold">{allCount}</span>
                        <span className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'منتج' : 'products'}</span>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Categories Button */}
                        <Button
                            onClick={() => setIsCategoriesOpen(true)}
                            className="bg-[#0066FF] hover:bg-blue-600 text-white border-none rounded-2xl h-12 px-5 flex items-center gap-2 font-black shadow-lg shadow-blue-500/20 transition-all"
                        >
                            <Tags className="w-4 h-4 text-white" />
                            {lang === 'ar' ? 'الفئات' : 'Categories'}
                        </Button>
                        {/* Shipping Button */}
                        <Button
                            onClick={() => setIsShippingOpen(true)}
                            className="bg-[#0066FF] hover:bg-blue-600 text-white border-none rounded-2xl h-12 px-5 flex items-center gap-2 font-black shadow-lg shadow-blue-500/20 transition-all"
                        >
                            <Truck className="w-4 h-4 text-white" />
                            {lang === 'ar' ? 'الشحن' : 'Shipping'}
                        </Button>
                        {/* Add Product Button */}
                        <Link href="/admin/products/new">
                            <Button
                                className="bg-[#0066FF] hover:bg-blue-600 text-white border-none rounded-2xl h-12 px-6 flex items-center gap-2 group font-black shadow-lg shadow-blue-500/20 transition-all"
                            >
                                <Plus className="w-5 h-5 text-white transition-transform group-hover:rotate-90" />
                                {lang === 'ar' ? 'إضافة منتج' : 'Add Product'}
                            </Button>
                        </Link>
                    </div>
                </div>
            </div>

            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                    <Search className={`absolute top-3.5 ${lang === 'ar' ? 'right-4' : 'left-4'} w-5 h-5 text-muted-foreground/60`} />
                    <Input aria-label={lang === 'ar' ? 'ابحث عن منتج...' : 'Search products...'} variant="bare"
                        type="text"
                        placeholder={lang === 'ar' ? 'ابحث عن منتج...' : 'Search products...'}
                        className={`w-full bg-card border border-border rounded-2xl py-3.5 ${lang === 'ar' ? 'pr-12 pl-6' : 'pl-12 pr-6'} text-sm focus:border-[#0066FF] outline-none transition-all`}
                        value={searchTerm}
                        onChange={(e) => { setSearchTerm(e.target.value); setPage(1) }}
                    />
                </div>
                <div className="relative">
                    <Filter className={`absolute top-3.5 ${lang === 'ar' ? 'right-4' : 'left-4'} w-4 h-4 text-muted-foreground/60`} />
                    <NativeSelect aria-label={lang === 'ar' ? "تصفية حسب الفئة" : "Filter by category"}
                        className={`bg-card border border-border rounded-2xl py-3.5 ${lang === 'ar' ? 'pr-12 pl-6' : 'pl-12 pr-6'} text-sm focus:border-[#0066FF] outline-none transition-all appearance-none min-w-[160px] text-muted-foreground/70 cursor-pointer`}
                        value={selectedCategory}
                        onChange={(e) => { setSelectedCategory(e.target.value); setPage(1) }}
                    >
                        <option value="all">{lang === 'ar' ? 'كل الفئات' : 'All Categories'}</option>
                        {categories.map((cat: any) => (
                            <option key={cat.id} value={cat.name}>
                                {lang === 'ar' ? cat.nameAr : cat.nameEn}
                            </option>
                        ))}
                    </NativeSelect>
                    <ChevronDown className={`absolute top-4 ${lang === 'ar' ? 'left-4' : 'right-4'} w-4 h-4 text-muted-foreground/60 pointer-events-none`} />
                </div>
            </div>

            {/* Products table */}
            <div className="bg-card border border-border rounded-4xl overflow-hidden shadow-none">
                <div className="overflow-x-auto">
                    <table className="w-full text-start">
                        <thead>
                            <tr className="border-b border-border bg-muted/30">
                                <th className="px-6 py-5 text-muted-foreground text-xs font-bold uppercase tracking-widest text-start">{lang === 'ar' ? 'المنتج' : 'Product'}</th>
                                <th className="px-6 py-5 text-muted-foreground text-xs font-bold uppercase tracking-widest text-start">{lang === 'ar' ? 'الفئة' : 'Category'}</th>
                                <th className="px-6 py-5 text-muted-foreground text-xs font-bold uppercase tracking-widest text-start">{lang === 'ar' ? 'السعر' : 'Price'}</th>
                                <th className="px-6 py-5 text-muted-foreground text-xs font-bold uppercase tracking-widest text-start">{lang === 'ar' ? 'الشحن' : 'Shipping'}</th>
                                <th className="px-6 py-5 text-muted-foreground text-xs font-bold uppercase tracking-widest text-start">{lang === 'ar' ? 'المخزون' : 'Stock'}</th>
                                <th className="px-6 py-5 text-muted-foreground text-xs font-bold uppercase tracking-widest text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {isLoading ? (
                                <tr><td colSpan={6} className="px-6 py-20 text-center">
                                    <Loader2 className="w-10 h-10 animate-spin text-[#0066FF] mx-auto" />
                                </td></tr>
                            ) : filteredProducts.length > 0 ? filteredProducts.map((p: any) => {
                                const zones = parseJsonStringArray(p.shippingZones)
                                return (
                                    <tr key={p.id} className="hover:bg-accent/50 transition-all group">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-4">
                                                <div className="w-12 h-12 rounded-xl bg-secondary flex items-center justify-center overflow-hidden border border-border shrink-0">
                                                    {p.image ? <img src={p.image} alt={p.name || ""} onError={(e) => { e.currentTarget.src = "/placeholder.svg" }} className="w-full h-full object-cover" /> : <Package className="w-5 h-5 text-muted-foreground/40" />}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-sm truncate max-w-[200px]">{lang === 'ar' ? p.nameAr || p.name : p.name}</p>
                                                    <div className="flex items-center gap-1.5 mt-0.5">
                                                        <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${p.active ? 'bg-green-500' : 'bg-zinc-600'}`} />
                                                        <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{p.active ? (p.tag || p.category) : (lang === 'ar' ? 'مخفي' : 'Hidden')}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-sm text-zinc-300">{resolveCategoryLabel(p.category)}</td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col">
                                                {p.discountPrice ? (
                                                    <><span className="text-emerald-500 font-bold text-sm">{p.discountPrice} {currencyLabel(lang)}</span>
                                                      <span className="text-[10px] text-muted-foreground line-through">{p.price} {currencyLabel(lang)}</span></>
                                                ) : <span className="font-bold text-sm">{p.price} {currencyLabel(lang)}</span>}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {zones.length === 0
                                                ? <span className="text-[10px] px-2 py-1 rounded-full bg-green-500/10 text-green-400 font-bold">{lang === 'ar' ? 'كل مصر' : 'All Egypt'}</span>
                                                : <span className="text-[10px] px-2 py-1 rounded-full bg-[#0066FF]/10 text-[#0066FF] font-bold">{zones.length} {lang === 'ar' ? 'محافظة' : 'Zones'}</span>}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-1.5 h-1.5 rounded-full ${p.stock > 0 ? 'bg-green-500' : 'bg-red-500'}`} />
                                                <span className="text-sm font-medium">{p.stock} {lang === 'ar' ? 'وحدة' : 'units'}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-end">
                                            <div className="flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                                                <Button aria-label={lang === 'ar' ? 'عرض التفاصيل' : 'View Details'} variant="bare" onClick={() => setViewingProduct(p)}
                                                    className="p-2 rounded-xl bg-secondary border border-border text-muted-foreground hover:text-[#0066FF] hover:bg-[#0066FF]/10 transition-all"
                                                    title={lang === 'ar' ? 'عرض التفاصيل' : 'View Details'}
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </Button>
                                                <Button aria-label={lang === 'ar' ? "تعديل" : "Edit"} variant="bare" onClick={() => { setEditingProduct(p); setIsAddModalOpen(true) }}
                                                    className="p-2 rounded-xl bg-secondary border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-all">
                                                    <Edit className="w-4 h-4" />
                                                </Button>
                                                <Button aria-label={lang === 'ar' ? "حذف" : "Delete"} variant="bare" onClick={() => setConfirmDelete({ isOpen: true, id: p.id })}
                                                    className="p-2 rounded-xl bg-secondary border border-border text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition-all">
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                )
                            }) : (
                                <tr>
                                    <td colSpan={6} className="px-6 py-20 text-center text-muted-foreground font-medium">
                                        {lang === 'ar' ? 'لا توجد منتجات تطابق البحث' : 'No products found matching your search'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Product Edit Modal (kept for editing, but adding is now on a new page) */}
            <AdminPagination
                page={page}
                totalPages={totalPages}
                total={total}
                lang={lang}
                onPageChange={setPage}
            />
            <AnimatePresence>
                {isAddModalOpen && (
                    <div role="dialog" aria-modal="true" aria-label={lang === 'ar' ? "حوار" : "Dialog"} className="fixed inset-0 z-100 flex items-center justify-center p-6 backdrop-blur-xl bg-black/80 overflow-y-auto pt-20 pb-20">
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="w-full max-w-6xl bg-popover border border-border rounded-4xl shadow-none overflow-hidden my-auto"
                        >
                            <div className="p-8 border-b border-border flex items-center justify-between bg-muted/30">
                                <div>
                                    <h2 className="text-2xl font-bold">{editingProduct ? (lang === 'ar' ? 'تعديل المنتج' : 'Edit Product') : (lang === 'ar' ? 'إضافة منتج جديد' : 'Add New Product')}</h2>
                                    <p className="text-xs text-muted-foreground mt-1">{lang === 'ar' ? 'أكمل بيانات المنتج بدقة.' : 'Fill in the product details correctly.'}</p>
                                </div>
                                <Button aria-label={lang === 'ar' ? "إغلاق" : "Close"} variant="bare" onClick={() => { setIsAddModalOpen(false); setEditingProduct(null) }} className="p-3 hover:bg-accent/50 rounded-2xl transition-all">
                                    <X className="w-6 h-6" />
                                </Button>
                            </div>

                            <form onSubmit={handleSubmit} className="p-10">
                                <div className="grid md:grid-cols-2 gap-8 mb-8">
                                    {/* Left Column */}
                                    <div className="space-y-6">
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="products-field-5" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'اسم المنتج (إنجليزي)' : 'Product Name (EN)'}</Label>
                                            <Input variant="bare" id="products-field-5" required className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground font-medium" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="products-field-6" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'اسم المنتج (عربي)' : 'Product Name (AR)'}</Label>
                                            <Input variant="bare" id="products-field-6" required className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-end text-foreground font-medium" value={formData.nameAr} onChange={e => setFormData({ ...formData, nameAr: e.target.value })} />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label variant="bare" htmlFor="products-field-7" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? "السعر (ج.م)" : "Price (EGP)"}</Label>
                                                <Input variant="bare" id="products-field-7" type="number" step="0.01" required className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label variant="bare" htmlFor="products-field-8" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? "سعر الخصم (ج.م)" : "Discount Price (EGP)"}</Label>
                                                <Input variant="bare" id="products-field-8" type="number" step="0.01" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none" value={formData.discountPrice} onChange={e => setFormData({ ...formData, discountPrice: e.target.value })} />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="products-field-9" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'الفئة' : 'Category'}</Label>
                                            <div className="relative">
                                                <NativeSelect id="products-field-9" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none appearance-none" value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}>
                                                    {formData.category && !categories.some((c: any) => c.name === formData.category) && (
                                                        <option value={formData.category}>
                                                            {formData.category} ({lang === "ar" ? "غير مدرج بالفئات" : "not in category list"})
                                                        </option>
                                                    )}
                                                    {categories.map(cat => <option key={cat.id} value={cat.name}>{lang === 'ar' ? cat.nameAr : cat.nameEn}</option>)}
                                                </NativeSelect>
                                                <ChevronDown className="absolute top-5 right-6 w-4 h-4 text-muted-foreground pointer-events-none" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label variant="bare" htmlFor="products-field-10" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'المخزون' : 'Stock'}</Label>
                                                <Input variant="bare" id="products-field-10" type="number" required className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none" value={formData.stock} onChange={e => setFormData({ ...formData, stock: e.target.value })} />
                                            </div>
                                            <div className="space-y-2">
                                                <Label variant="bare" htmlFor="products-field-11" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'الوسم' : 'Tag'}</Label>
                                                <Input variant="bare" id="products-field-11" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none" value={formData.tag} placeholder="NEW, SALE, etc." onChange={e => setFormData({ ...formData, tag: e.target.value })} />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right Column */}
                                    <div className="space-y-6">
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="products-field-12" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'رابط الصورة الرئيسية' : 'Main Image URL'}</Label>
                                            <div className="flex gap-4 items-center">
                                                <Input variant="bare" id="products-field-12" className="flex-1 bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none" value={formData.image} placeholder="https://..." onChange={e => setFormData({ ...formData, image: e.target.value })} />
                                                {formData.image && <div className="w-14 h-14 rounded-2xl bg-secondary border border-border overflow-hidden shrink-0"><img src={formData.image} alt={formData.name || ""} onError={(e) => { e.currentTarget.src = "/placeholder.svg" }} className="w-full h-full object-cover" /></div>}
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label variant="bare" htmlFor="products-field-13" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'روابط المعرض (مفصولة بفاصلة)' : 'Gallery URLs (comma separated)'}</Label>
                                            <Textarea variant="bare" id="products-field-13" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none min-h-[80px]" value={formData.gallery} placeholder="url1, url2, url3..." onChange={e => setFormData({ ...formData, gallery: e.target.value })} />
                                        </div>

                                        {/* ── {lang === 'ar' ? 'مناطق الشحن' : 'Shipping Zones'} ── */}
                                        <div className="space-y-2">
                                            <Label variant="bare" id="products-field-14-label" className="text-xs font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                                                <Truck className="w-3.5 h-3.5 text-[#0066FF]" />
                                                {lang === 'ar' ? 'مناطق الشحن' : 'Shipping Zones'}
                                            </Label>
                                            {allZones.length === 0 ? (
                                                <div aria-labelledby="products-field-14-label" role="group" className="flex items-center gap-3 p-4 rounded-2xl bg-secondary border border-border text-sm text-muted-foreground">
                                                    <Truck className="w-4 h-4 text-muted-foreground/40" />
                                                    أضف مناطق الشحن أولاً من زر "Shipping"
                                                </div>
                                            ) : (
                                                <ZonePicker allZones={allZones} selected={selectedZones} onChange={setSelectedZones} />
                                            )}
                                            <p className="text-[10px] text-muted-foreground/60">
                                                {selectedZones.length === 0 ? '⚡ فارغ = يشحن لجميع المحافظات تلقائياً' : `✓ ${selectedZones.length} محافظة محددة`}
                                            </p>
                                        </div>

                                        {/* ── Visibility Toggle ── */}
                                        <div className="p-6 rounded-3xl bg-muted/30 border border-border flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${formData.active ? 'bg-green-500/10 text-green-500' : 'bg-muted text-muted-foreground'}`}>
                                                    {formData.active ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-black text-foreground">{lang === 'ar' ? 'حالة العرض' : 'Visibility'}</p>
                                                    <p className="text-[10px] text-muted-foreground">{formData.active ? (lang === 'ar' ? 'نشط في المتجر' : 'Active in Store') : (lang === 'ar' ? 'مخفي عن العملاء' : 'Hidden from Shop')}</p>
                                                </div>
                                            </div>
                                            <Button variant="bare" 
                                                type="button" 
                                                onClick={() => setFormData({ ...formData, active: !formData.active })}
                                                className={`w-12 h-6 rounded-full relative transition-all duration-300 ${formData.active ? 'bg-green-600' : 'bg-zinc-700'}`}
                                            >
                                                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-300 ${formData.active ? (lang === 'ar' ? 'left-1' : 'right-1') : (lang === 'ar' ? 'right-1' : 'left-1')}`} />
                                            </Button>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-8 pt-8 border-t border-border space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2 min-w-0">
                                            <Label variant="bare" htmlFor="products-field-15" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'وصف قصير (إنجليزي)' : 'Short description (EN)'}</Label>
                                            <Textarea variant="bare" id="products-field-15" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none min-h-[120px]" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
                                        </div>
                                        <div className="space-y-2 min-w-0">
                                            <Label variant="bare" htmlFor="products-field-16" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'وصف قصير (عربي)' : 'Short description (AR)'}</Label>
                                            <Textarea variant="bare" id="products-field-16" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-end min-h-[120px]" value={formData.descriptionAr} onChange={e => setFormData({ ...formData, descriptionAr: e.target.value })} />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="space-y-2 min-w-0">
                                            <Label variant="bare" htmlFor="products-field-17" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'وصف طويل (إنجليزي)' : 'Long description (EN)'}</Label>
                                            <Textarea variant="bare" id="products-field-17" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none min-h-[180px]" value={formData.longDescription} onChange={e => setFormData({ ...formData, longDescription: e.target.value })} />
                                        </div>
                                        <div className="space-y-2 min-w-0">
                                            <Label variant="bare" htmlFor="products-field-18" className="text-xs font-black text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'وصف طويل (عربي)' : 'Long description (AR)'}</Label>
                                            <Textarea variant="bare" id="products-field-18" className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-end min-h-[180px]" value={formData.longDescriptionAr} onChange={e => setFormData({ ...formData, longDescriptionAr: e.target.value })} />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex gap-4 pt-6 border-t border-border">
                                    <Button variant="secondary" type="button" onClick={() => { setIsAddModalOpen(false); setEditingProduct(null) }}
                                        className="flex-1 h-16 rounded-4xl border border-zinc-800 text-muted-foreground hover:text-foreground transition-all bg-transparent font-bold">
                                        Cancel
                                    </Button>
                                    <Button type="submit" disabled={isSaving} className="flex-1 h-16 rounded-4xl bg-[#0066FF] hover:bg-blue-600 text-white font-black text-lg shadow-xl shadow-blue-500/20 uppercase tracking-widest">
                                        {editingProduct ? (lang === 'ar' ? 'حفظ التغييرات' : 'Save Changes') : (lang === 'ar' ? 'إنشاء المنتج' : 'Create Product')}
                                    </Button>
                                </div>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Shipping Modal */}
            <AnimatePresence>
                {isShippingOpen && <ShippingModal onClose={() => { setIsShippingOpen(false); fetchZones() }} />}
            </AnimatePresence>

            {/* Categories Modal */}
            <AnimatePresence>
                {isCategoriesOpen && <CategoriesModal onClose={() => { setIsCategoriesOpen(false); fetchCategories() }} />}
            </AnimatePresence>

            {/* Product Detail Modal */}
            <AnimatePresence>
                {viewingProduct && (
                    <ProductDetailModal 
                        product={viewingProduct} 
                        lang={lang} 
                        onClose={() => setViewingProduct(null)} 
                    />
                )}
            </AnimatePresence>

            {/* Final deletion confirm */}
            <ConfirmDialog 
                isOpen={confirmDelete.isOpen}
                onConfirm={() => confirmDelete.id && handleDelete(confirmDelete.id)}
                onCancel={() => setConfirmDelete({ isOpen: false, id: null })}
                title={lang === 'ar' ? 'حذف المنتج؟' : 'Delete Product?'}
                message={lang === 'ar' ? 'هل أنت متأكد من رغبتك في حذف هذا المنتج نهائياً؟' : 'Are you sure you want to permanently delete this product?'}
                confirmText={lang === 'ar' ? 'حذف' : 'Delete'}
                cancelText={lang === 'ar' ? 'إلغاء' : 'Cancel'}
            />
        </div>
    )
}
