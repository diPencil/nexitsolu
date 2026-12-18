"use client"

import { useSession, signOut } from "next-auth/react"
import { useRouter, usePathname } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { LayoutDashboard, Package, ShoppingCart, Users, MessageCircle, Inbox, LogOut, Menu, X, ChevronRight, Bell, Settings, ExternalLink, Briefcase, ShieldCheck, Clock, Star, FileText, Truck, Warehouse, ScrollText, Wallet, Layers, ListOrdered, Bot } from "lucide-react"
import { useState, useEffect } from "react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { motion, AnimatePresence } from "framer-motion"
import { ThemeToggle } from "@/components/providers/theme-toggle"
import { adminFetch, ensureArray } from "@/lib/shared/admin-fetch"
import { Button } from "@/components/ui/actions/button"

interface NavItem {
    name: string
    icon: any
    href: string
    count?: number | null
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const { data: session, status } = useSession()
    const router = useRouter()
    const pathname = usePathname()
    const { lang, setLang } = useLanguage()
    const [isSidebarOpen, setIsSidebarOpen] = useState(false)
    const [stats, setStats] = useState<any>(null)

    useEffect(() => {
        if (window.innerWidth >= 768) setIsSidebarOpen(true)
    }, [])

    useEffect(() => {
        const fetchStats = async () => {
            const result = await adminFetch<{ stats?: unknown }>("/api/admin/stats")
            if (result.ok && result.data?.stats) {
                setStats(result.data.stats)
            }
        }
        fetchStats()
        const interval = setInterval(fetchStats, 30000) // update every 30s
        return () => clearInterval(interval)
    }, [])

    // Public chrome (topbar, navbar, footer) already returns null on
    // /admin routes, so no DOM mutation is needed here (A-15).

    useEffect(() => {
        if (status === "unauthenticated") {
            router.push("/login?redirect=/admin")
        }
        if (status === "authenticated" && (session?.user as any)?.role !== "ADMIN") {
            router.push("/")
        }
    }, [status, session, router])

    if (status === "loading") {
        return (
            <div className="fixed inset-0 bg-background flex items-center justify-center z-9999">
                <div className="flex flex-col items-center gap-4">
                    <Image src="/nexit-logo.png" alt="Nexit Logo" width={150} height={40} className="w-auto h-8 animate-pulse dark:hidden" />
                    <Image src="/nexitlogo.png" alt="Nexit Logo" width={150} height={40} className="w-auto h-8 animate-pulse brightness-110 hidden dark:block" />
                    <p className="text-muted-foreground text-sm animate-pulse">{lang === 'ar' ? 'جاري تحميل لوحة التحكم...' : 'Loading admin panel...'}</p>
                </div>
            </div>
        )
    }

    if (status !== "authenticated" || (session?.user as any)?.role !== "ADMIN") {
        return null
    }

    const menuGroups: { title: string, items: NavItem[] }[] = [
        {
            title: lang === 'ar' ? 'الرئيسية' : 'Main',
            items: [
                { name: lang === 'ar' ? 'الرئيسية' : 'Dashboard', icon: LayoutDashboard, href: '/admin' },
            ]
        },
        {
            title: lang === 'ar' ? 'المتجر' : 'Shop',
            items: [
                { name: lang === 'ar' ? 'المنتجات' : 'Products', icon: Package, href: '/admin/products', count: stats?.totalProducts },
                { name: lang === 'ar' ? 'الطلبات' : 'Orders', icon: ShoppingCart, href: '/admin/orders', count: stats?.totalOrders },
                { name: lang === 'ar' ? 'الفواتير' : 'Invoices', icon: FileText, href: '/admin/invoices', count: stats?.totalInvoices },
                { name: lang === 'ar' ? 'عروض السعر' : 'Quotations', icon: FileText, href: '/admin/quotations', count: stats?.totalQuotations },
                { name: lang === 'ar' ? 'طلبات عروض الأسعار' : 'Quotation Requests', icon: Inbox, href: '/admin/quotation-requests', count: stats?.newQuotationRequests },
                { name: lang === 'ar' ? 'التقييمات' : 'Reviews', icon: Star, href: '/admin/reviews', count: stats?.totalReviews },
            ]
        },
        {
            title: lang === 'ar' ? 'العملاء' : 'CRM',
            items: [
                { name: lang === 'ar' ? 'العملاء' : 'Customers', icon: Users, href: '/admin/customers', count: stats?.totalCustomers },
                { name: lang === 'ar' ? 'الشركات' : 'Companies', icon: Briefcase, href: '/admin/companies', count: stats?.totalCompanies },
            ]
        },
        {
            title: lang === 'ar' ? 'الخدمات' : 'Services',
            items: [
                { name: lang === 'ar' ? 'الاشتراكات' : 'Subscriptions', icon: Briefcase, href: '/admin/subscriptions', count: stats?.totalSubscriptions },
                { name: lang === 'ar' ? 'خطط الاشتراك' : 'Subscription plans', icon: ListOrdered, href: '/admin/subscription-plans', count: stats?.totalSubscriptionPlans },
                { name: lang === 'ar' ? 'خدمات الاشتراك' : 'Subscription services', icon: Layers, href: '/admin/subscription-services', count: stats?.totalSubscriptionServices },
                { name: lang === 'ar' ? 'العقود' : 'Contracts', icon: ShieldCheck, href: '/admin/managed-it', count: stats?.totalManagedIT },
                { name: lang === 'ar' ? 'الدعم الفني' : 'Tech Support', icon: ShieldCheck, href: '/admin/tech-support', count: stats?.totalTechSupport },
            ]
        },
        {
            title: lang === 'ar' ? 'المستودع' : 'Inventory',
            items: [
                { name: lang === 'ar' ? 'الموردين' : 'Suppliers', icon: Truck, href: '/admin/suppliers', count: stats?.totalSuppliers },
                { name: lang === 'ar' ? 'المشتريات' : 'Purchases', icon: Warehouse, href: '/admin/purchases', count: stats?.totalPurchases },
                { name: lang === 'ar' ? 'مصروفات خاصة' : 'Internal expenses', icon: Wallet, href: '/admin/internal-expenses', count: stats?.totalInternalExpenses },
            ]
        },
        {
            title: lang === 'ar' ? 'التواصل' : 'Communication',
            items: [
                { name: lang === 'ar' ? 'تواصل معنا' : 'Contact Us', icon: Inbox, href: '/admin/contact-messages', count: stats?.totalContactMessages },
                { name: lang === 'ar' ? 'المحادثات' : 'Messages', icon: MessageCircle, href: '/admin/messages', count: stats?.totalConversations },
            ]
        },
        {
            title: lang === 'ar' ? 'النظام' : 'System',
            items: [
                { name: lang === 'ar' ? 'سجل النشاط' : 'Activity log', icon: ScrollText, href: '/admin/activity' },
                { name: lang === 'ar' ? 'تعلم نيكسيت' : 'NexBot learning', icon: Bot, href: '/admin/nexbot' },
                { name: lang === 'ar' ? 'الإعدادات' : 'Settings', icon: Settings, href: '/admin/settings' },
            ]
        }
    ]

    const navItems = menuGroups.flatMap(group => group.items)
    const currentPage = navItems.find(item => item.href === pathname)?.name || (lang === 'ar' ? 'الرئيسية' : 'Dashboard')

    const handleLogout = async () => {
        await signOut({ redirect: true, callbackUrl: '/' })
    }

    return (
        <div className="fixed inset-0 bg-background text-foreground flex z-999 transition-colors duration-300" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
            {/* Sidebar */}
            <aside
                className={`${isSidebarOpen ? 'w-[260px]' : 'w-0'} border-e border-border bg-sidebar overflow-hidden flex flex-col transition-all duration-300 fixed md:relative h-full z-50`}
            >
                {/* Logo */}
                <div className="p-5 flex items-center gap-3 border-b border-border shrink-0">
                    <Link href="/admin" className="flex items-center gap-2 mb-1">
                        {/* Light Mode Logo */}
                        <Image src="/nexit-logo.png" alt="Nexit Logo" width={140} height={32} className="h-8 w-auto object-contain shrink-0 dark:hidden" />
                        {/* Dark Mode Logo */}
                        <Image src="/nexitlogo.png" alt="Nexit Logo" width={140} height={32} className="h-8 w-auto object-contain brightness-110 shrink-0 hidden dark:block" />
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-[0.2em] bg-accent/10 px-2 py-0.5 rounded-md border border-border hidden sm:block mt-1">{lang === 'ar' ? 'الأدمن' : 'Admin'}</span>
                    </Link>
                </div>

                {/* Nav */}
                <nav 
                    className="flex-1 px-3 py-6 space-y-8 overflow-y-auto select-none"
                    data-lenis-prevent="true"
                >
                    {menuGroups.map((group, groupIndex) => (
                        <div key={groupIndex} className="space-y-1">
                            <p className="px-3 text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-3">
                                {group.title}
                            </p>
                            {group.items.map((item) => {
                                const isActive = pathname === item.href
                                const hasCount = item.count !== undefined && item.count !== null
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        onClick={() => { if (window.innerWidth < 768) setIsSidebarOpen(false) }}
                                        className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${isActive
                                            ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20'
                                            : 'text-muted-foreground hover:bg-primary hover:text-primary-foreground hover:shadow-lg hover:shadow-primary/15'
                                        }`}
                                    >
                                        <item.icon className={`w-[18px] h-[18px] shrink-0 transition-colors ${isActive ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-primary-foreground'}`} />
                                        <span className="truncate flex-1">{item.name}</span>
                                        {hasCount && (
                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border border-border transition-colors ${isActive ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary group-hover:bg-primary-foreground/20 group-hover:text-primary-foreground'}`}>
                                                {item.count}
                                            </span>
                                        )}
                                    </Link>
                                )
                            })}
                        </div>
                    ))}
                </nav>

                {/* User + Logout */}
                <div className="p-3 border-t border-border mt-auto">
                    {/* User Info */}
                    <div className="flex items-center gap-3 px-3 py-2 mb-2">
                        <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center shrink-0 overflow-hidden relative">
                            <Image src="/favicon.png" alt="Admin" fill className="object-contain p-1" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-foreground truncate">{session?.user?.name || 'Admin'}</p>
                            <p className="text-[10px] text-muted-foreground truncate">{session?.user?.email}</p>
                        </div>
                    </div>

                    {/* Logout Button */}
                    <Button variant="bare"
                        onClick={handleLogout}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all w-full text-start font-medium"
                    >
                        <LogOut className="w-4 h-4 shrink-0" />
                        {lang === 'ar' ? 'تسجيل خروج' : 'Logout'}
                    </Button>
                </div>
            </aside>

            {/* Mobile Overlay */}
            {isSidebarOpen && (
                <div
                    className="fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-sm"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden" data-lenis-prevent="true">
                {/* Top Bar */}
                <header data-admin="true" className="h-14 border-b border-border bg-background/90 backdrop-blur-xl sticky top-0 z-30 px-4 md:px-6 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                        <Button variant="bare" aria-label={lang === 'ar' ? "تبديل القائمة الجانبية" : "Toggle sidebar"} aria-expanded={isSidebarOpen}
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            className="p-2 rounded-lg border border-border hover:bg-accent transition-all text-muted-foreground hover:text-foreground"
                        >
                            {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                        </Button>
                        <div className="hidden sm:flex items-center gap-2 text-sm">
                            <Link href="/admin" className="text-muted-foreground hover:text-foreground transition-colors">{lang === 'ar' ? 'الأدمن' : 'Admin'}</Link>
                            <ChevronRight className={`w-3 h-3 text-muted-foreground/50 ${lang === 'ar' ? 'rotate-180' : ''}`} />
                            <span className="text-foreground font-medium">{currentPage}</span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Language Toggle */}
                        <Button variant="bare"
                            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border hover:bg-accent transition-all text-xs font-bold text-muted-foreground hover:text-foreground"
                            title={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
                            aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
                        >
                            <span className="text-base leading-none">{lang === 'ar' ? '🇬🇧' : '🇪🇬'}</span>
                            <span className="hidden sm:inline">{lang === 'ar' ? 'EN' : 'عربي'}</span>
                        </Button>

                        <ThemeToggle />

                        {/* Notifications */}
                        <NotificationBell lang={lang} />
                        
                        <Link
                            href="/"
                            target="_blank"
                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border hover:bg-accent transition-all text-xs text-muted-foreground hover:text-foreground"
                        >
                            <ExternalLink className="w-3 h-3" />
                            <span className="hidden sm:inline">{lang === 'ar' ? 'الموقع' : 'View Site'}</span>
                        </Link>
                    </div>
                </header>

                {/* Page Content */}
                <div className="flex-1 p-4 md:p-6 lg:p-8 overflow-y-auto min-h-0" data-lenis-prevent="true">
                    {children}
                </div>
            </div>
        </div>
    )
}

function NotificationBell({ lang }: { lang: string }) {
    const [notifications, setNotifications] = useState<any[]>([])
    const [isOpen, setIsOpen] = useState(false)
    const [isLoading, setIsLoading] = useState(false)
    const router = useRouter()

    const fetchNotifications = async () => {
        const result = await adminFetch<unknown[]>('/api/admin/notifications')
        if (result.ok) {
            setNotifications(ensureArray(result.data))
        }
    }

    useEffect(() => {
        fetchNotifications()
        
        // Setup polling interval since real-time websocket might not be configured
        const interval = setInterval(() => {
            fetchNotifications()
        }, 10000) // Poll every 10 seconds
        
        return () => clearInterval(interval)
    }, [])

    const unreadCount = notifications.filter(n => !n.read).length

    const markAllAsRead = async () => {
        const result = await adminFetch('/api/admin/notifications', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        })
        if (result.ok) {
            setNotifications(prev => prev.map(n => ({ ...n, read: true })))
        }
    }

    const handleNotificationClick = async (n: any) => {
        if (!n.read) {
            const result = await adminFetch('/api/admin/notifications', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: n.id })
            })
            if (result.ok) {
                setNotifications(prev => prev.map(notif => notif.id === n.id ? { ...notif, read: true } : notif))
            }
        }

        setIsOpen(false)

        switch(n.type) {
             case 'ORDER': router.push('/admin/orders'); break;
             case 'REVIEW': router.push('/admin/reviews'); break;
             case 'CUSTOMER': router.push('/admin/customers'); break;
             case 'CONTACT': router.push('/admin/contact-messages'); break;
             case 'SUPPORT': router.push('/admin/tech-support'); break;
             case 'MANAGED_IT': router.push('/admin/managed-it'); break;
             case 'MESSAGE': router.push('/admin/messages'); break;
             case 'SUBSCRIPTION': router.push('/admin/subscriptions'); break;
             case 'QUOTATION_REQUEST': router.push('/admin/quotation-requests'); break;
             case 'QUOTATION': router.push('/admin/quotations'); break;
             case 'INVOICE': router.push('/admin/invoices'); break;
             case 'PURCHASE': router.push('/admin/purchases'); break;
             case 'SYSTEM': router.push('/admin'); break;
             default: router.push('/admin'); break;
        }
    }

    return (
        <div className="relative">
            <Button aria-label={lang === 'ar' ? "التنبيهات" : "Notifications"} variant="bare" 
                onClick={() => setIsOpen(!isOpen)}
                className="p-2 rounded-lg border border-border hover:bg-accent transition-all relative text-muted-foreground hover:text-foreground"
            >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                    <div className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-primary border-2 border-background text-[9px] text-primary-foreground flex items-center justify-center font-bold">
                        {unreadCount}
                    </div>
                )}
            </Button>

            <AnimatePresence>
                {isOpen && (
                    <>
                        <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
                        <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            className={`absolute top-full ${lang === 'ar' ? 'left-0' : 'right-0'} mt-2 w-80 bg-popover border border-border rounded-2xl shadow-xl shadow-foreground/10 z-50 overflow-hidden`}
                        >
                            <div className="p-4 border-b border-border flex items-center justify-between">
                                <h3 className="font-bold text-sm">{lang === 'ar' ? 'التنبيهات' : 'Notifications'}</h3>
                                {unreadCount > 0 && (
                                    <Button variant="bare" 
                                        onClick={markAllAsRead}
                                        className="text-[10px] text-[#0066FF] hover:underline font-bold"
                                    >
                                        {lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all as read'}
                                    </Button>
                                )}
                            </div>
                            <div className="max-h-80 overflow-y-auto">
                                {notifications.length === 0 ? (
                                    <div className="p-8 text-center text-muted-foreground text-xs">
                                        {lang === 'ar' ? 'لا توجد تنبيهات' : 'No notifications'}
                                    </div>
                                ) : (
                                    notifications.map(n => {
                                        const parseBilingual = (value: unknown) => {
                                            const text = typeof value === 'string' ? value : ''
                                            const cut = text.indexOf('|')
                                            return cut === -1 ? [text, text] : [text.slice(0, cut), text.slice(cut + 1)]
                                        }
                                        const [titleAr, titleEn] = parseBilingual(n.title)
                                        const [msgAr, msgEn] = parseBilingual(n.message)
                                        const displayTitle = lang === 'ar' ? titleAr : titleEn
                                        const displayMsg = lang === 'ar' ? msgAr : msgEn

                                        return (
                                            <div 
                                                key={n.id} 
                                                onClick={() => handleNotificationClick(n)}
                                                className={`p-4 border-b border-border last:border-0 hover:bg-accent transition-colors cursor-pointer ${!n.read ? 'bg-primary/5' : ''}`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${n.type === 'ORDER' ? 'bg-emerald-500' : 'bg-[#0066FF]'}`} />
                                                    <div className="flex-1 min-w-0">
                                                        <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${!n.read ? 'text-foreground' : 'text-muted-foreground'}`}>{displayTitle}</p>
                                                        <p className={`text-xs leading-relaxed ${!n.read ? 'text-foreground/80' : 'text-muted-foreground'}`}>{displayMsg}</p>
                                                        <p className="text-[8px] text-muted-foreground mt-2 flex items-center gap-1 uppercase font-bold tracking-tighter">
                                                            <Clock className="w-2 h-2" />
                                                            {new Date(n.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    )
}
