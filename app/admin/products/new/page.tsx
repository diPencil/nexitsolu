"use client"

import { useState, useEffect } from "react"
import { Loader2, Truck, DollarSign, CheckSquare, Square, ChevronDown, Save, ArrowLeft, Eye, EyeOff } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Button } from "@/components/ui/actions/button"
import { Input } from "@/components/ui/forms/input"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { Textarea } from "@/components/ui/forms/textarea"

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
                    <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/30">
                        <Button variant="bare" type="button" onClick={() => onChange(allZones.map(z => z.name))} className="text-xs font-bold text-[#0066FF] hover:underline">{lang === 'ar' ? 'تحديد الكل' : 'Select All'}</Button>
                        <Button variant="bare" type="button" onClick={() => onChange([])} className="text-xs font-bold text-red-400 hover:underline">{lang === 'ar' ? 'مسح الكل' : 'Clear All'}</Button>
                    </div>
                    <div className="max-h-64 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {allZones.map(z => (
                            <Button variant="bare" key={z.name} type="button" onClick={() => toggle(z.name)}
                                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition-all text-start ${selected.includes(z.name) ? 'bg-[#0066FF]/10 text-[#0066FF] border border-[#0066FF]/30' : 'text-muted-foreground hover:bg-accent/50 border border-transparent'}`}>
                                {selected.includes(z.name) ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4 text-muted-foreground/40" />}
                                <span className="font-bold truncate">{lang === 'ar' ? z.nameAr : z.nameEn}</span>
                            </Button>
                        ))}
                    </div>
                    <div className="px-4 py-3 border-t border-border bg-muted/20">
                        <Button variant="bare" type="button" onClick={() => setOpen(false)} className="nexit-primary w-full">{lang === 'ar' ? 'تم' : 'Done'}</Button>
                    </div>
                </div>
            )}
        </div>
    )
}

export default function NewProductPage() {
    const { lang } = useLanguage()
    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)
    const [allZones, setAllZones] = useState<any[]>([])
    const [selectedZones, setSelectedZones] = useState<string[]>([])
    const [categories, setCategories] = useState<any[]>([])
    
    const [formData, setFormData] = useState({
        name: "", nameAr: "", description: "", descriptionAr: "",
        longDescription: "", longDescriptionAr: "",
        price: "", discountPrice: "", category: "",
        stock: "10", tag: "NEW", image: "", gallery: "", active: true
    })

    useEffect(() => {
        adminFetch<unknown[]>("/api/admin/shipping").then((result) => {
            if (!result.ok) {
                setAllZones([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل مناطق الشحن" : "Failed to load shipping zones")
                return
            }
            setAllZones(ensureArray(result.data))
        })
        adminFetch<unknown[]>("/api/admin/categories").then((result) => {
            if (!result.ok) {
                setCategories([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل الفئات" : "Failed to load categories")
                return
            }
            setCategories(ensureArray(result.data))
        })
    }, [lang])

    useEffect(() => {
        if (!categories.length) return
        setFormData((fd) => {
            if (fd.category && categories.some((c: any) => c.name === fd.category)) return fd
            return { ...fd, category: categories[0].name }
        })
    }, [categories])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (isLoading) return
        setIsLoading(true)
        try {
            const result = await adminFetch("/api/products", {
                method: "POST",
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
            toast.success(lang === 'ar' ? "تم إضافة المنتج!" : "Product added!")
            router.push("/admin/products")
        } catch { toast.error(lang === 'ar' ? "خطأ في حفظ المنتج" : "Error saving product") }
        finally { setIsLoading(false) }
    }

    return (
        <div className="max-w-7xl mx-auto pb-20 space-y-8 px-4 md:px-0">
            <div className="flex items-center justify-between">
                <Button variant="ghost" className="rounded-2xl gap-2 text-muted-foreground hover:text-foreground" onClick={() => router.push("/admin/products")}>
                    <ArrowLeft className="w-4 h-4" />
                    {lang === 'ar' ? "رجوع" : "Back"}
                </Button>
                <div>
                   <h1 className="text-3xl font-black text-center">{lang === 'ar' ? "إضافة منتج جديد" : "Add New Product"}</h1>
                   <p className="text-muted-foreground text-sm text-center mt-1">{lang === 'ar' ? 'أنشئ منتجاً جديداً لمتجر NexIT' : 'Create a fresh product listing for NexIT Store'}</p>
                </div>
                <div className="w-20" /> {/* Spacer */}
            </div>

            <form onSubmit={handleSubmit} className="bg-card border border-border rounded-[3rem] p-10 shadow-none relative overflow-hidden group">
                {/* Glow behind */}
                <div className="absolute -right-32 -top-32 w-96 h-96 bg-[#0066FF]/5 blur-[120px] rounded-full pointer-events-none" />
                
                <div className="grid lg:grid-cols-2 gap-10 relative z-10">
                    {/* Left Column */}
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <Label variant="bare" htmlFor="products-new-field-1" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'اسم المنتج (إنجليزي)' : 'Product Title (English)'}</Label>
                            <Input variant="bare" id="products-new-field-1" required className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none text-foreground font-bold transition-all shadow-inner" value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                            <Label variant="bare" htmlFor="products-new-field-2" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'اسم المنتج (عربي)' : 'Arabic Title'}</Label>
                            <Input variant="bare" id="products-new-field-2" required className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none text-end text-foreground font-bold transition-all shadow-inner" value={formData.nameAr} onChange={e => setFormData({ ...formData, nameAr: e.target.value })} />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="products-new-field-3" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'السعر الأساسي (ج.م)' : 'Base Price (EGP)'}</Label>
                                <div className="relative">
                                    <DollarSign className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0066FF]" />
                                    <Input variant="bare" id="products-new-field-3" type="number" step="0.01" required className="w-full bg-muted/30 border border-border rounded-2xl py-5 pl-14 pr-6 focus:border-[#0066FF] outline-none font-black text-emerald-500" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="products-new-field-4" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'السعر الخاص (ج.م)' : 'Special Price (EGP)'}</Label>
                                <Input variant="bare" id="products-new-field-4" type="number" step="0.01" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none font-bold text-muted-foreground" value={formData.discountPrice} onChange={e => setFormData({ ...formData, discountPrice: e.target.value })} />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="products-new-field-5" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'الفئة' : 'Category'}</Label>
                                <NativeSelect id="products-new-field-5" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none appearance-none font-bold" value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}>
                                    {categories.length > 0 ? (
                                        categories.map(cat => <option key={cat.id} value={cat.name}>{lang === 'ar' ? cat.nameAr : cat.nameEn}</option>)
                                    ) : (
                                        <option value="">{lang === 'ar' ? 'أضف فئة من لوحة المنتجات أولاً' : 'Add a category from Products admin first'}</option>
                                    )}
                                </NativeSelect>
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="products-new-field-6" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'المخزون' : 'Inventory Stock'}</Label>
                                <Input variant="bare" id="products-new-field-6" type="number" required className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none font-bold" value={formData.stock} onChange={e => setFormData({ ...formData, stock: e.target.value })} />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="new-product-tag" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">
                                    {lang === 'ar' ? 'الوسم' : 'Tag'}
                                </Label>
                                <Input
                                    id="new-product-tag"
                                    className="w-full bg-muted/30 border border-border rounded-2xl h-auto py-5 px-6 focus:border-[#0066FF] outline-none font-bold"
                                    value={formData.tag}
                                    placeholder="NEW, SALE, etc."
                                    onChange={e => setFormData({ ...formData, tag: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" id="products-new-field-7-label" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">
                                    {lang === 'ar' ? 'الظهور في المتجر' : 'Store Visibility'}
                                </Label>
                                <Button variant="bare" aria-labelledby="products-new-field-7-label"
                                    type="button"
                                    onClick={() => setFormData({ ...formData, active: !formData.active })}
                                    aria-pressed={formData.active}
                                    className={`w-full rounded-2xl py-5 px-6 border font-bold flex items-center justify-center gap-2 transition-all ${formData.active ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500' : 'bg-muted/30 border-border text-muted-foreground'}`}
                                >
                                    {formData.active ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                                    {formData.active
                                        ? (lang === 'ar' ? 'ظاهر للعملاء' : 'Visible to customers')
                                        : (lang === 'ar' ? 'مخفي عن العملاء' : 'Hidden from customers')}
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Right Column */}
                    <div className="space-y-6">
                        <div className="space-y-2">
                            <Label variant="bare" htmlFor="products-new-field-8" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'الصورة الرئيسية' : 'Main Cover Image'}</Label>
                            <div className="group/img relative">
                                <Input id="products-new-field-8" variant="bare" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none transition-all" value={formData.image} placeholder={lang === 'ar' ? "الصق رابط الصورة المباشر..." : "Paste direct image link..."} onChange={e => setFormData({ ...formData, image: e.target.value })} />
                                {formData.image && (
                                    <div className="mt-4 aspect-video rounded-3xl bg-secondary border border-border overflow-hidden shadow-none">
                                        <img src={formData.image} alt={formData.name || ""} onError={(e) => { e.currentTarget.src = "/placeholder.svg" }} className="w-full h-full object-cover" />
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label variant="bare" htmlFor="products-new-field-9" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'معرض الصور (مفصولة بفاصلة)' : 'Image Gallery (Comma Separated)'}</Label>
                            <Textarea variant="bare" id="products-new-field-9" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none min-h-[100px] text-sm" value={formData.gallery} placeholder="url1, url2, url3..." onChange={e => setFormData({ ...formData, gallery: e.target.value })} />
                        </div>
                        <div className="space-y-2 pt-2">
                            <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2 flex items-center gap-2">
                                <Truck className="w-3.5 h-3.5 text-[#0066FF]" />
                                {lang === 'ar' ? 'تغطية الشحن' : 'Shipping Coverage'}
                            </span>
                            <ZonePicker allZones={allZones} selected={selectedZones} onChange={setSelectedZones} />
                            <p className="text-[9px] text-muted-foreground/60 px-2">{lang === 'ar' ? 'اتركها فارغة للشحن لجميع المحافظات.' : 'Leave empty to enable nationwide shipping.'}</p>
                        </div>
                    </div>
                </div>

                {/* Full-width description rows: EN | AR side by side */}
                <div className="mt-10 pt-10 border-t border-border space-y-8 relative z-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2 min-w-0">
                            <Label variant="bare" htmlFor="products-new-field-11" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'وصف قصير (إنجليزي)' : 'Short description (EN)'}</Label>
                            <Textarea variant="bare" id="products-new-field-11" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none min-h-[140px] text-sm" value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
                        </div>
                        <div className="space-y-2 min-w-0">
                            <Label variant="bare" htmlFor="products-new-field-12" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2 text-end block md:text-start">وصف قصير (AR)</Label>
                            <Textarea variant="bare" id="products-new-field-12" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none min-h-[140px] text-sm text-end" value={formData.descriptionAr} onChange={e => setFormData({ ...formData, descriptionAr: e.target.value })} />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2 min-w-0">
                            <Label variant="bare" htmlFor="products-new-field-13" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2">{lang === 'ar' ? 'وصف طويل (إنجليزي)' : 'Long description (EN)'}</Label>
                            <Textarea variant="bare" id="products-new-field-13" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none min-h-[220px] text-sm" value={formData.longDescription} placeholder={lang === 'ar' ? "المواصفات الكاملة وتفاصيل صفحة المنتج..." : "Full specs, details for the product page..."} onChange={e => setFormData({ ...formData, longDescription: e.target.value })} />
                        </div>
                        <div className="space-y-2 min-w-0">
                            <Label variant="bare" htmlFor="products-new-field-14" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-2 text-end block md:text-start">وصف طويل (AR)</Label>
                            <Textarea variant="bare" id="products-new-field-14" className="w-full bg-muted/30 border border-border rounded-2xl py-5 px-6 focus:border-[#0066FF] outline-none min-h-[220px] text-sm text-end" value={formData.longDescriptionAr} onChange={e => setFormData({ ...formData, longDescriptionAr: e.target.value })} />
                        </div>
                    </div>
                </div>

                <div className="mt-12 pt-8 border-t border-border flex gap-4">
                    <Button type="button" variant="ghost" className="h-16 flex-1 rounded-3xl border border-border bg-transparent text-muted-foreground hover:text-foreground" onClick={() => router.push("/admin/products")}>
                        {lang === 'ar' ? 'تجاهل' : 'Discard'}
                    </Button>
                    <Button disabled={isLoading} type="submit" className="h-16 flex-2 rounded-3xl bg-[#0066FF] hover:bg-blue-600 text-white font-black text-lg gap-3">
                        {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Save className="w-6 h-6" />}
                        {lang === 'ar' ? 'نشر المنتج' : 'Publish Product'}
                    </Button>
                </div>
            </form>
        </div>
    )
}
