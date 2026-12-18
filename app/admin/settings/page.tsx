"use client"

import { useState, useEffect } from "react"
import { useSession } from "next-auth/react"
import { Shield, User, Mail, Globe, Edit2, Loader2, Save, X, Phone, MessageSquare, Briefcase, MapPin, AtSign, Bell } from "lucide-react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { toast } from "sonner"
import { Button } from "@/components/ui/actions/button"
import Image from "next/image"
import { adminFetch, ensureArray, toastAdminError } from "@/lib/shared/admin-fetch"
import { Input } from "@/components/ui/forms/input"
import { Label } from "@/components/ui/forms/label"
import { NativeSelect } from "@/components/ui/forms/native-select"
import { GOVERNORATES, governorateLabel, statusLabel } from "@/lib/shared/admin-labels"

export default function AdminSettings() {
    const { data: session, status: sessionStatus, update } = useSession()
    const { lang, setLang, t } = useLanguage()
    
    const [isEditing, setIsEditing] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const [isFetching, setIsFetching] = useState(true)
    const [userData, setUserData] = useState<any>(null)
    const [formData, setFormData] = useState({
        name: "",
        email: "",
        username: "",
        password: "",
        phone: "",
        whatsapp: "",
        position: "",
        governorate: "",
        role: "ADMIN"
    })

    const [originalFormData, setOriginalFormData] = useState<typeof formData | null>(null)
    const [admins, setAdmins] = useState<any[]>([])
    const [isAdminLoading, setIsAdminLoading] = useState(false)

    const fetchAdmins = async () => {
        setIsAdminLoading(true)
        try {
            const result = await adminFetch<unknown[]>("/api/admin/customers?role=ADMIN")
            if (!result.ok) {
                setAdmins([])
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل المسؤولين" : "Failed to load admins")
                return
            }
            setAdmins(ensureArray(result.data))
        } finally {
            setIsAdminLoading(false)
        }
    }

    const fetchUserData = async () => {
        const userId = (session?.user as any)?.id
        if (!userId) {
            setIsFetching(false)
            return
        }

        try {
            const result = await adminFetch<any>(`/api/admin/customers/${userId}`)
            if (!result.ok || !result.data) {
                toastAdminError(result.error, lang === 'ar' ? "فشل تحميل الإعدادات" : "Failed to load settings")
                return
            }
            {
                const data = result.data
                setUserData(data)
                const loadedFormData = {
                    name: data.name || "",
                    email: data.email || "",
                    username: data.username || "",
                    password: "",
                    phone: data.phone || "",
                    whatsapp: data.whatsapp || "",
                    position: data.position || "",
                    governorate: data.governorate || "",
                    role: data.role || "ADMIN"
                }
                setFormData(loadedFormData)
                setOriginalFormData(loadedFormData)
            }
        } catch (error) {
            toast.error(lang === 'ar' ? "فشل تحميل الإعدادات" : "Failed to load settings")
        } finally {
            setIsFetching(false)
        }
    }

    useEffect(() => {
        if ((session?.user as any)?.id) {
            fetchUserData()
        } else if (sessionStatus !== "loading") {
            setIsFetching(false)
        }
    }, [(session?.user as any)?.id, sessionStatus])

    const startEditing = () => {
        setOriginalFormData({ ...formData })
        setIsEditing(true)
    }

    const cancelEditing = () => {
        if (originalFormData) {
            setFormData({ ...originalFormData })
        }
        setIsEditing(false)
    }

    useEffect(() => {
        if (!isEditing) {
            fetchAdmins()
        }
    }, [isEditing])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        const userId = (session?.user as any)?.id
        if (!userId) return
        if (formData.password && formData.password.length < 8) {
            toast.error(t('admin.phase0.password_optional_hint'))
            return
        }

        setIsLoading(true)
        try {
            const result = await adminFetch(`/api/admin/customers/${userId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            })

            if (!result.ok) {
                toastAdminError(result.error, lang === 'ar' ? "حدث خطأ ما" : "Something went wrong")
                return
            }
            {
                toast.success(lang === 'ar' ? "تم تحديث الإعدادات بنجاح" : "Settings updated successfully")
                setIsEditing(false)
                setFormData(prev => ({ ...prev, password: "" })) 
                
                await fetchUserData()
                
                await update({
                    name: formData.name,
                    email: formData.email,
                    username: formData.username,
                    phone: formData.phone,
                    whatsapp: formData.whatsapp,
                    position: formData.position,
                    governorate: formData.governorate
                })
            }
        } catch (error) {
            toast.error(lang === 'ar' ? "فشل التحديث" : "Failed to update")
        } finally {
            setIsLoading(false)
        }
    }

    if (isFetching && !userData) {
        return (
            <div className="flex flex-col items-center justify-center py-32 space-y-4">
                <Loader2 className="w-10 h-10 animate-spin text-[#0066FF]" />
                <p className="text-muted-foreground animate-pulse">{lang === 'ar' ? 'جاري تحميل الإعدادات...' : 'Loading settings...'}</p>
            </div>
        )
    }

    return (
        <div className="space-y-6 pb-32">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold mb-2">{lang === 'ar' ? 'الإعدادات' : 'Settings'}</h1>
                    <p className="text-muted-foreground">{lang === 'ar' ? 'إعدادات حسابك والبيانات الشخصية.' : 'Manage your account and personal info.'}</p>
                </div>
                <div className="flex items-center gap-4">
                    {!isEditing && (
                        <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-border px-4 py-2 rounded-2xl">
                            <Shield className="w-4 h-4 text-[#0066FF]" />
                            <span className="text-sm font-bold">{admins.length}</span>
                            <span className="text-xs text-muted-foreground uppercase tracking-widest">{lang === 'ar' ? 'مدير' : 'admins'}</span>
                        </div>
                    )}
                    {!isEditing && (
                        <Button onClick={startEditing} className="bg-[#0066FF] hover:bg-blue-600 rounded-2xl h-12 px-6 flex items-center gap-2 group text-primary-foreground">
                            <Edit2 className="w-4 h-4 transition-transform group-hover:scale-110" />
                            {lang === 'ar' ? 'تعديل الحساب' : 'Edit Account'}
                        </Button>
                    )}
                </div>
            </div>

            {isEditing ? (
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="rounded-3xl bg-card border border-border overflow-hidden p-8 space-y-8 shadow-none">
                        <div className="flex items-center gap-3 border-b border-border pb-6">
                            <div className="p-2.5 rounded-xl bg-[#0066FF]/10 border border-[#0066FF]/20">
                                <User className="w-5 h-5 text-[#0066FF]" />
                            </div>
                            <div>
                                <h2 className="text-lg font-bold">{lang === 'ar' ? 'تحديث البيانات الشخصية' : 'Update Personal Information'}</h2>
                                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-black">{lang === 'ar' ? 'قم بتحديث بياناتك لتظهر بشكل صحيح في النظام' : 'Update your details to appear correctly in the system'}</p>
                            </div>
                        </div>
                        
                        <div className="grid md:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-1" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'الاسم بالكامل' : 'Full Name'}</Label>
                                <Input variant="bare" id="settings-field-1" 
                                    required 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all shadow-inner" 
                                    value={formData.name} 
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })} 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-2" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'اسم المستخدم' : 'Username'}</Label>
                                <Input variant="bare" id="settings-field-2" 
                                    required 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all shadow-inner" 
                                    value={formData.username} 
                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })} 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-3" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email Address'}</Label>
                                <Input variant="bare" id="settings-field-3" 
                                    required 
                                    type="email" 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all shadow-inner" 
                                    value={formData.email} 
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })} 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-4" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}</Label>
                                <Input variant="bare" id="settings-field-4"
                                    minLength={8}
                                    type="password" 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all shadow-inner" 
                                    value={formData.password} 
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })} 
                                    placeholder={lang === 'ar' ? "اتركه فارغاً دون تغيير" : "Leave blank to keep unchanged"} 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-5" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}</Label>
                                <Input variant="bare" id="settings-field-5" 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all shadow-inner" 
                                    value={formData.phone} 
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })} 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-6" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'واتساب' : 'WhatsApp'}</Label>
                                <Input variant="bare" id="settings-field-6" 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all shadow-inner" 
                                    value={formData.whatsapp} 
                                    onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })} 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-7" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'المسمى الوظيفي' : 'Job Position'}</Label>
                                <Input variant="bare" id="settings-field-7" 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all shadow-inner" 
                                    value={formData.position} 
                                    onChange={(e) => setFormData({ ...formData, position: e.target.value })} 
                                />
                            </div>
                            <div className="space-y-2">
                                <Label variant="bare" htmlFor="settings-field-8" className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ms-1">{lang === 'ar' ? 'المحافظة' : 'Governorate'}</Label>
                                <NativeSelect id="settings-field-8" 
                                    className="w-full bg-secondary border border-border rounded-2xl py-4 px-6 focus:border-[#0066FF] outline-none text-foreground transition-all appearance-none"
                                    value={formData.governorate}
                                    onChange={(e) => setFormData({ ...formData, governorate: e.target.value })}
                                >
                                    <option value="">{lang === 'ar' ? 'اختر الموقع' : 'Select Location'}</option>
                                    {GOVERNORATES.map(gov => (
                                        <option key={gov.value} value={gov.value}>{lang === 'ar' ? gov.ar : gov.value}</option>
                                    ))}
                                </NativeSelect>
                            </div>
                        </div>

                        <div className="pt-6 flex gap-4">
                            <Button variant="secondary" type="button" onClick={cancelEditing} className="flex-1 h-16 rounded-3xl border border-border bg-secondary text-foreground hover:bg-muted font-bold uppercase tracking-widest text-xs">
                                <X className="w-5 h-5 me-2" />
                                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                            </Button>
                            <Button type="submit" disabled={isLoading} className="flex-1 h-16 rounded-3xl bg-[#0066FF] hover:bg-blue-600 text-primary-foreground font-black text-sm shadow-none uppercase tracking-[0.2em]">
                                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : (
                                    <>
                                        <Save className="w-5 h-5 me-2" />
                                        {lang === 'ar' ? 'حفظ التغييرات' : 'Save Changes'}
                                    </>
                                )}
                            </Button>
                        </div>
                    </div>
                </form>
            ) : (
                <>
                    {/* Profile Section */}
                    <div className="rounded-3xl bg-card border border-border overflow-hidden shadow-none">
                        <div className="p-6 border-b border-border flex items-center justify-between bg-white/2">
                            <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-muted-foreground" />
                                <h2 className="text-sm font-bold">{lang === 'ar' ? 'معلومات الحساب' : 'Account Information'}</h2>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-emerald-500 font-black bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 uppercase tracking-widest">
                                <Shield className="w-3 h-3" />
                                {lang === 'ar' ? 'مدير النظام' : 'SYSTEM ADMIN'}
                            </div>
                        </div>
                        <div className="p-8">
                            <div className="flex flex-col md:flex-row items-center md:items-start gap-8">
                                <div className="w-24 h-24 rounded-3xl bg-secondary flex items-center justify-center border-2 border-border relative overflow-hidden p-4">
                                    <Image src="/favicon.png" alt="Admin" fill className="object-contain p-4" />
                                </div>
                                <div className="flex-1 text-center md:text-start space-y-4">
                                    <div>
                                        <h3 className="font-black text-3xl mb-1 text-foreground">{userData?.name || 'Admin'}</h3>
                                        <p className="text-muted-foreground font-medium flex items-center justify-center md:justify-start gap-2">
                                            <AtSign className="w-4 h-4 text-[#0066FF]" />
                                            {userData?.username || t('admin.phase5.settings_no_username')}
                                        </p>
                                    </div>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                        <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/2 border border-border">
                                            <Mail className="w-4 h-4 text-muted-foreground" />
                                            <span className="text-muted-foreground font-medium">{userData?.email}</span>
                                        </div>
                                        {userData?.phone && (
                                            <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/2 border border-border">
                                                <Phone className="w-4 h-4 text-muted-foreground" />
                                                <span className="text-muted-foreground font-medium">{userData?.phone}</span>
                                            </div>
                                        )}
                                        {userData?.whatsapp && (
                                            <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/2 border border-border">
                                                <MessageSquare className="w-4 h-4 text-emerald-500" />
                                                <span className="text-muted-foreground font-medium">{userData?.whatsapp}</span>
                                            </div>
                                        )}
                                        {userData?.position && (
                                            <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/2 border border-border">
                                                <Briefcase className="w-4 h-4 text-purple-500" />
                                                <span className="text-muted-foreground font-medium">{userData?.position}</span>
                                            </div>
                                        )}
                                        {userData?.governorate && (
                                            <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/2 border border-border">
                                                <MapPin className="w-4 h-4 text-rose-500" />
                                                <span className="text-muted-foreground font-medium">{governorateLabel(userData?.governorate, lang)}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="p-6 rounded-3xl bg-card border border-border hover:border-[#0066FF]/30 transition-all group overflow-hidden relative shadow-none">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-[#0066FF]/5 blur-3xl rounded-full" />
                            <div className="flex items-center justify-between mb-8">
                                <div className="p-3 rounded-2xl bg-secondary border border-border">
                                    <Globe className="w-5 h-5 text-muted-foreground group-hover:text-[#0066FF] transition-colors" />
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-[#0066FF] bg-[#0066FF]/10 px-3 py-1 rounded-full">{lang === 'ar' ? 'النظام' : 'System'}</span>
                            </div>
                            <h4 className="text-lg font-bold mb-1">{lang === 'ar' ? 'اللغة الافتراضية' : 'Default Language'}</h4>
                            <p className="text-sm text-muted-foreground mb-6">{lang === 'ar' ? 'تغيير لغة لوحة التحكم' : 'Change dashboard display language'}</p>
                            <div className="grid grid-cols-2 gap-2" role="group" aria-label={lang === 'ar' ? 'لغة لوحة التحكم' : 'Dashboard language'}>
                                <Button variant="bare" type="button" onClick={() => setLang('en')} aria-pressed={lang === 'en'} className={`p-4 rounded-2xl border font-black text-sm transition-all ${lang === 'en' ? 'bg-[#0066FF]/10 border-[#0066FF]/40 text-[#0066FF]' : 'bg-white/2 border-border text-muted-foreground hover:text-foreground'}`}>
                                    English
                                </Button>
                                <Button variant="bare" type="button" onClick={() => setLang('ar')} aria-pressed={lang === 'ar'} className={`p-4 rounded-2xl border font-black text-sm transition-all ${lang === 'ar' ? 'bg-[#0066FF]/10 border-[#0066FF]/40 text-[#0066FF]' : 'bg-white/2 border-border text-muted-foreground hover:text-foreground'}`}>
                                    العربية
                                </Button>
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-3">{t('admin.phase5.settings_language_note')}</p>
                        </div>

                        <div className="p-6 rounded-3xl bg-card border border-border hover:border-purple-500/30 transition-all group overflow-hidden relative shadow-none">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 blur-3xl rounded-full" />
                            <div className="flex items-center justify-between mb-8">
                                <div className="p-3 rounded-2xl bg-secondary border border-border">
                                    <Bell className="w-5 h-5 text-muted-foreground group-hover:text-purple-500 transition-colors" />
                                </div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-purple-500 bg-purple-500/10 px-3 py-1 rounded-full">{lang === 'ar' ? 'تنبيه' : 'Alert'}</span>
                            </div>
                            <h4 className="text-lg font-bold mb-1">{t('admin.phase5.settings_notifications_title')}</h4>
                            <p className="text-sm text-muted-foreground mb-6">{t('admin.phase5.settings_notifications_desc')}</p>
                            <div className="p-4 rounded-2xl bg-white/2 border border-border font-black text-sm text-muted-foreground">
                                {t('admin.phase5.settings_notifications_state')}
                            </div>
                        </div>
                    </div>

                    <div className="rounded-3xl bg-card border border-border overflow-hidden shadow-none">
                        <div className="p-6 border-b border-border flex items-center justify-between bg-white/2">
                            <div className="flex items-center gap-2">
                                <Shield className="w-4 h-4 text-[#0066FF]" />
                                <h2 className="text-sm font-bold">{t('admin.phase5.settings_admin_accounts')}</h2>
                            </div>
                            <div className="text-[10px] text-muted-foreground font-black bg-white/5 px-3 py-1 rounded-full border border-border uppercase tracking-widest">
                                {admins.length} {lang === 'ar' ? 'حساب' : 'Accounts'}
                            </div>
                        </div>
                        <div className="p-6">
                            {isAdminLoading ? (
                                <div className="flex justify-center p-8">
                                    <Loader2 className="w-6 h-6 animate-spin text-[#0066FF]" />
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {admins.map((admin) => (
                                        <div key={admin.id} className="flex items-center gap-4 p-4 rounded-2xl bg-white/2 border border-border hover:border-[#0066FF]/20 transition-all">
                                            <div className="w-10 h-10 rounded-xl bg-linear-to-br from-[#0066FF]/20 to-purple-600/20 flex items-center justify-center font-bold text-foreground border border-border shrink-0">
                                                {admin.name?.[0]?.toUpperCase() || 'A'}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-bold text-foreground truncate">{admin.name}</p>
                                                <p className="text-[10px] text-muted-foreground truncate">@{admin.username || 'admin'}</p>
                                            </div>
                                            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border ${admin.status === 'BLOCKED' ? 'bg-red-500/10 border-red-500/20' : 'bg-emerald-500/10 border-emerald-500/20'}`}>
                                                <div className={`w-1.5 h-1.5 rounded-full ${admin.status === 'BLOCKED' ? 'bg-red-500' : 'bg-emerald-500 animate-pulse'}`} />
                                                <span className={`text-[8px] font-black uppercase tracking-tighter ${admin.status === 'BLOCKED' ? 'text-red-500' : 'text-emerald-500'}`}>{statusLabel(admin.status || 'ACTIVE', lang)}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}
