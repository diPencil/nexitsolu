"use client"

import { Button } from "@/components/ui/actions/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/navigation/tabs"
import { GlowingEffect } from "@/components/ui/data-display/glowing-effect"
import { ArrowRight, CheckCircle2, Server, Smartphone, Cloud, ShieldCheck, Database, Layout, Star, Quote, ArrowUpRight, ChevronLeft, ChevronRight, ShoppingBag, Sparkles, Bot, Heart, Share2 } from "lucide-react"
import { useEffect, useState, useRef, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import dynamic from "next/dynamic"
const NexBotAI = dynamic(() => import("@/components/chat/nexbot-ai").then((m) => m.NexBotAI), { ssr: false })
import { useSession } from "next-auth/react"
import { toast } from "sonner"
import { HeroSection } from "@/components/sections/hero"

import { useLanguage } from "@/lib/i18n/i18n-context"
import { STORE_CATEGORY_LABELS } from "@/lib/shared/store-categories"
import { CASE_STUDIES_DATA } from "./resources/case-studies/case-studies-data"
import { ARTICLES_CONTENT } from "./resources/tech-insights/articles-data"


const CATEGORIES_MAP = STORE_CATEGORY_LABELS

export default function Home() {
  const [activeStep, setActiveStep] = useState(0)
  const [products, setProducts] = useState<any[]>([])
  const [dbCategories, setDbCategories] = useState<any[]>([])
  const [isProductsLoading, setIsProductsLoading] = useState(true)
  const [isMounted, setIsMounted] = useState(false)
  const { lang, t } = useLanguage()
  const isAr = lang === "ar"
  const { status: sessionStatus } = useSession()
  const [homeFavorites, setHomeFavorites] = useState<string[]>([])

  // R2 (A2-10): home card Heart and Share were decorative buttons
  // nested inside the product link. They now run the same
  // favorite and share actions as the store, outside the link.
  useEffect(() => {
    if (sessionStatus !== "authenticated") return
    fetch("/api/favorites?ids=1")
      .then(async (res) => {
        if (!res.ok) return
        const data = await res.json()
        if (Array.isArray(data)) {
          setHomeFavorites(data.map((f: any) => f.productId))
        }
      })
      .catch(() => {})
  }, [sessionStatus])

  const toggleHomeFavorite = async (productId: string) => {
    if (sessionStatus !== "authenticated") {
      window.location.href = "/login"
      return
    }
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      })
      if (!res.ok) throw new Error("toggle failed")
      const data = await res.json()
      setHomeFavorites((prev) =>
        data.status === "added"
          ? [...prev, productId]
          : prev.filter((id) => id !== productId)
      )
    } catch {
      toast.error(t("common.load_failed"))
    }
  }

  const shareHomeProduct = async (productId: string) => {
    const url = `${window.location.origin}/store/${productId}`
    try {
      await navigator.clipboard.writeText(url)
      toast.success(t("common.copied"))
    } catch {
      toast.error(t("common.copy_failed"))
    }
  }
  const journeyRef = useRef<HTMLDivElement>(null)
  const servicesRef = useRef<HTMLDivElement>(null)
  const homeCategoriesScrollRef = useRef<HTMLDivElement>(null)
  const [featuredStoreTab, setFeaturedStoreTab] = useState("all")
  const [featuredProgress, setFeaturedProgress] = useState({ thumbWidth: 100, offset: 0, progress: 0 })

  const updateFeaturedProgress = (el?: HTMLDivElement | null) => {
    const carousel = el ?? (document.getElementById(`products-carousel-${featuredStoreTab}`) as HTMLDivElement | null)
    if (!carousel) return
    const maxScroll = carousel.scrollWidth - carousel.clientWidth
    const thumbWidth = carousel.scrollWidth > 0
      ? Math.min(100, Math.max(8, (carousel.clientWidth / carousel.scrollWidth) * 100))
      : 100
    // Chrome/Safari report negative scrollLeft in RTL; abs() normalizes both directions.
    const progress = maxScroll > 0 ? Math.min(1, Math.abs(carousel.scrollLeft) / maxScroll) : 0
    const offset = progress * (100 - thumbWidth)
    setFeaturedProgress((prev) =>
      Math.abs(prev.thumbWidth - thumbWidth) < 0.01 && Math.abs(prev.offset - offset) < 0.01 && Math.abs(prev.progress - progress) < 0.001
        ? prev
        : { thumbWidth, offset, progress }
    )
  }

  useEffect(() => {
    const update = () => updateFeaturedProgress()
    const raf = requestAnimationFrame(update)
    window.addEventListener("resize", update)
    const carousel = document.getElementById(`products-carousel-${featuredStoreTab}`)
    const observer = carousel && typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null
    if (carousel && observer) observer.observe(carousel)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", update)
      observer?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featuredStoreTab, products, isProductsLoading, lang])

  const seekFeaturedProgress = (ratio: number, behavior: ScrollBehavior = "smooth") => {
    const carousel = document.getElementById(`products-carousel-${featuredStoreTab}`) as HTMLDivElement | null
    if (!carousel) return
    const maxScroll = carousel.scrollWidth - carousel.clientWidth
    if (maxScroll <= 0) return
    const clamped = Math.min(1, Math.max(0, ratio))
    carousel.scrollTo({ left: (isAr ? -1 : 1) * clamped * maxScroll, behavior })
  }

  const handleFeaturedTrackPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    let ratio = (event.clientX - rect.left) / rect.width
    if (isAr) ratio = 1 - ratio
    seekFeaturedProgress(ratio, event.type === "pointermove" ? "auto" : "smooth")
  }

  const handleFeaturedTrackKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    const visualDirection = event.key === "ArrowRight" ? 1 : -1
    const direction = isAr ? -visualDirection : visualDirection
    seekFeaturedProgress(featuredProgress.progress + direction * 0.1)
  }

  const scrollJourney = (direction: "left" | "right") => {
    if (journeyRef.current) {
      const scrollAmount = direction === "left" ? -300 : 300
      journeyRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" })
    }
  }

  const scrollServices = (direction: "left" | "right") => {
    if (servicesRef.current) {
      const scrollAmount = direction === "left" ? -400 : 400
      servicesRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" })
    }
  }

  /** Horizontal chip strip: LTR scrollport so scrollLeft / scrollBy work; row-reverse keeps Arabic order. */
  const scrollCategoryStrip = (el: HTMLDivElement | null, direction: 1 | -1) => {
    if (!el) return
    const amount = Math.min(280, Math.max(120, el.clientWidth * 0.85))
    el.scrollBy({ left: direction * amount, behavior: "smooth" })
  }

  useEffect(() => {
    setIsMounted(true)
    const fetchProducts = async () => {
      try {
        const res = await fetch("/api/products?page=1&pageSize=48")
        const text = await res.text()
        if (!res.ok) {
          console.error("Failed to fetch products:", res.status, text.slice(0, 200))
          return
        }
        try {
          const parsed = JSON.parse(text)
          const list = Array.isArray(parsed) ? parsed : parsed?.items
          setProducts(Array.isArray(list) ? list : [])
        } catch {
          console.error("Products API returned non-JSON:", text.slice(0, 200))
          setProducts([])
        }
      } catch (error) {
        console.error("Failed to fetch products (network):", error)
      } finally {
        setIsProductsLoading(false)
      }
    }
    const fetchCategories = async () => {
      try {
        const res = await fetch("/api/categories")
        const text = await res.text()
        let data: unknown
        try {
          data = JSON.parse(text)
        } catch {
          setDbCategories([])
          return
        }
        setDbCategories(Array.isArray(data) ? data : [])
      } catch {
        setDbCategories([])
      }
    }
    fetchProducts()
    fetchCategories()
  }, [])

  useEffect(() => {
    const handleStepScroll = () => {
      const stepsSection = document.getElementById("process-steps")
      if (!stepsSection) return

      const rect = stepsSection.getBoundingClientRect()
      const viewHeight = window.innerHeight
      if (rect.top < viewHeight && rect.bottom > 0) {
        const stepProgress = Math.abs(rect.top) / rect.height
        const stepIndex = Math.floor(stepProgress * 4)
        setActiveStep(Math.min(Math.max(stepIndex, 0), 3))
      }
    }

    window.addEventListener("scroll", handleStepScroll)
    return () => {
      window.removeEventListener("scroll", handleStepScroll)
    }
  }, [])

  const techIcons = [
    { name: "Workstations", arName: "محطات العمل", icon: Server },
    { name: "Cloud Infrastructure", arName: "البنية التحتية السحابية", icon: Cloud },
    { name: "Cybersecurity", arName: "الأمن السيبراني", icon: ShieldCheck },
    { name: "Data Centers", arName: "مراكز البيانات", icon: Database },
    { name: "Networking", arName: "الشبكات المتطورة", icon: Layout },
    { name: "Enterprise IT", arName: "حلول الشركات", icon: Server },
    { name: "Laptops", arName: "أجهزة الابتوب", icon: Layout },
    { name: "Automation (RPA)", arName: "الأتمتة والذكاء", icon: ShieldCheck },
  ];

  const capabilities = [
    { key: "it_accelerators", tag: "Infrastructure", image: "/services/it-accelerators/Managed-IT-Operations.jpg", color: "bg-primary", href: "/services/it-accelerators" },
    { key: "digital", tag: "Marketing", image: "/services/digital/Digital-Marketing-Strategy.jpg", color: "bg-purple-600", href: "/services/digital" },
    { key: "software", tag: "Development", image: "/services/software/Custom-Development.jpg", color: "bg-teal-600", href: "/services/software" },
    { key: "hardware", tag: "Enterprise", image: "/services/hardware/Server-&-Workstation-Preparation.jpg", color: "bg-orange-600", href: "/services/hardware" },
    { key: "hosting_vps", tag: "Cloud", image: "/services/hosting-vps/Cloud-Hosting.jpg", color: "bg-muted", href: "/services/hosting-vps" },
  ];

  const safeCategories = Array.isArray(dbCategories) ? dbCategories : []
  const storeTabs = [
    { id: "all", labelEn: "All", labelAr: "الكل", filter: () => true },
    ...safeCategories.map((c: any) => ({
      id: c.name,
      labelEn: c.nameEn,
      labelAr: c.nameAr,
      filter: (p: any) =>
        String(p.category || "").toLowerCase() === String(c.name).toLowerCase(),
    })),
  ]

  const categoryBadgeLabel = (slug: string | undefined) => {
    const s = (slug || "").toLowerCase()
    const row = safeCategories.find((c: any) => String(c.name).toLowerCase() === s)
    if (row) return lang === "ar" ? row.nameAr : row.nameEn
    return CATEGORIES_MAP[s]?.[lang] || slug || ""
  }

  return (
    <main dir={lang === "ar" ? "rtl" : "ltr"} className="relative bg-background text-foreground selection:bg-primary/80 selection:text-primary-foreground pb-16 md:pb-32 overflow-x-hidden">
      <HeroSection />

      {/* Trust / Metrics Strip */}
      <section className="relative z-20 py-12 border-y border-border bg-card/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
            <div className="space-y-2">
              <p className="text-4xl font-light text-[#0066FF]">50+</p>
              <p className="text-[10px] text-muted-foreground/70 uppercase tracking-[0.2em]">{t("trust.metrics.projects")}</p>
            </div>
            <div className="space-y-2">
              <p className="text-4xl font-light text-[#0066FF]">10+</p>
              <p className="text-[10px] text-muted-foreground/70 uppercase tracking-[0.2em]">{t("trust.metrics.years")}</p>
            </div>
            <div className="space-y-2">
              <p className="text-4xl font-light text-[#0066FF]">100%</p>
              <p className="text-[10px] text-muted-foreground/70 uppercase tracking-[0.2em]">{t("trust.metrics.clients")}</p>
            </div>
          </div>
          {/* R2 (A2-31): metrics and testimonials are owner claims;
              label their basis honestly until the owner confirms
              each figure and quote against records. */}
          <p className="mt-6 text-center text-[11px] text-muted-foreground/60">
            {t("common.metrics_note")}
          </p>
        </div>
      </section>

      {/* Services Section (Reference Style) */}
      <section className="relative z-20 py-16 md:py-32 px-6 lg:px-24 bg-background overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-8">
            <div className="flex items-center gap-6">
              <div className="p-3 bg-secondary rounded-2xl">
                <Layout className="w-6 h-6 text-[#0066FF]" />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
                <h2 className="text-3xl md:text-5xl font-medium text-foreground tracking-tight">
                  {lang === "ar" ? "أهم" : "Our"} <span className="text-[#0066FF]">{lang === "ar" ? "الخدمات" : "Services"}</span>
                </h2>
                {/* Scroll Controls */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={lang === "ar" ? "تمرير الخدمات" : "Scroll services"}
                    onClick={() => scrollServices(lang === "ar" ? "right" : "left")}
                    className="p-3 rounded-full border border-border hover:bg-primary hover:border-primary transition-all group/btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <ChevronLeft className="w-5 h-5 text-muted-foreground group-hover/btn:text-primary-foreground" />
                  </button>
                  <button
                    type="button"
                    aria-label={lang === "ar" ? "تمرير الخدمات" : "Scroll services"}
                    onClick={() => scrollServices(lang === "ar" ? "left" : "right")}
                    className="p-3 rounded-full border border-border hover:bg-primary hover:border-primary transition-all group/btn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    <ChevronRight className="w-5 h-5 text-muted-foreground group-hover/btn:text-primary-foreground" />
                  </button>
                </div>
              </div>
            </div>
            <p className="text-muted-foreground/70 max-w-sm md:text-end text-sm leading-relaxed">
              {t("capabilities.description")}
            </p>
          </div>

          <div className="h-px w-full bg-muted/50 mb-10" />

          <div
            ref={servicesRef}
            className="flex flex-row gap-3 md:gap-6 overflow-x-auto snap-x snap-mandatory [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] pb-8 h-full"
          >
            {capabilities.map((item, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -8 }}
                className="relative group pt-4 md:pt-8 shrink-0 w-[75vw] sm:w-[280px] md:w-[320px] snap-center"
              >
                {/* Layered Cards Effect behind */}
                <div className="absolute top-2 left-3 right-3 h-8 md:top-4 md:left-6 md:right-6 md:h-16 bg-secondary rounded-2xl md:rounded-[32px] -z-10" />
                <div className="absolute top-4 left-2 right-2 h-8 md:top-7 md:left-4 md:right-4 md:h-16 bg-muted rounded-2xl md:rounded-[32px] -z-10" />

                {/* Main Card */}
                <div className={`relative rounded-3xl md:rounded-[32px] overflow-hidden ${i === 0 ? "bg-card border md:bg-primary border-primary" : "bg-card"} border border-border shadow-none dark:shadow-2xl transition-all duration-500 h-full flex flex-col group/main`}>
                  <div className="p-6 md:p-8 border-b border-border min-h-[100px] md:min-h-[130px] flex flex-col justify-center">
                    <h3 className="text-lg md:text-xl font-black text-foreground tracking-tight leading-tight mb-2">{t(`capabilities.cards.${item.key}.title`)}</h3>
                    <p className={`text-xs md:text-sm ${i === 0 ? "text-primary-foreground" : "text-muted-foreground"} font-medium line-clamp-2 leading-relaxed opacity-80`}>
                      {t(`capabilities.cards.${item.key}.description`)}
                    </p>
                  </div>

                  <div className="relative p-5 md:p-6 grow flex flex-col justify-end">
                    <div className="relative aspect-video w-full rounded-xl md:rounded-2xl overflow-hidden border border-border bg-muted shadow-inner">
                      <Image
                        src={item.image}
                        alt={t(`capabilities.cards.${item.key}.title`)}
                        fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        className={`object-cover transition-transform duration-1000 ${i === 0 ? "opacity-100 grayscale-0" : "opacity-80 grayscale group-hover/main:grayscale-0 group-hover/main:opacity-100"} group-hover/main:scale-110`}
                      />
                    </div>

                    {/* Floating Button */}
                    <Link
                      href={item.href || "#"}
                      aria-label={t(`capabilities.cards.${item.key}.title`)}
                      className={`absolute bottom-4 md:bottom-6 inset-e-4 md:inset-e-6 p-2.5 md:p-3.5 rounded-full z-20 shadow-2xl transition-all duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${i === 0 ? "bg-primary md:bg-white dark:bg-primary text-primary-foreground md:text-[#0066FF] dark:text-primary-foreground" : "bg-muted text-foreground backdrop-blur-xl border border-border group-hover/main:bg-primary group-hover/main:text-primary-foreground group-hover/main:border-[#0066FF]"}`}
                    >
                      <ArrowUpRight className={`w-4 h-4 md:w-5 md:h-5 ${lang === "ar" ? "-scale-x-100" : ""}`} />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* View All Services CTA */}
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mt-16 p-6 md:p-8 border border-border bg-secondary backdrop-blur-sm rounded-4xl flex flex-col xl:flex-row justify-between items-center gap-6"
          >
            <h3 className="text-xl md:text-2xl font-medium text-foreground tracking-tight text-center xl:text-start shrink-0">
              {lang === "ar" ? "دعنا نلقي نظرة على" : "Let's Have a Look at"} <span className="text-[#0066FF]">{lang === "ar" ? "خدماتنا" : "Our Services"}</span>
            </h3>
            <div className="flex flex-wrap items-center justify-center xl:justify-end gap-2 sm:gap-3 w-full">
              {[
                { name: "IT", href: "/services/it-accelerators" },
                { name: "Digital", href: "/services/digital" },
                { name: "Software", href: "/services/software" },
                { name: "Hardware", href: "/services/hardware" },
                { name: "Hosting & VPS", href: "/services/hosting-vps" },
              ].map((service, i) => (
                <Button key={i} asChild size="sm">
                  <Link href={service.href} className="w-auto flex-auto sm:flex-none">
                    {service.name}
                  </Link>
                </Button>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Featured Store Section (Reference Style) */}
      <section className="relative z-20 py-16 md:py-24 px-4 md:px-6 lg:px-24 bg-background overflow-hidden border-y border-border">
        <div className="max-w-7xl mx-auto">
          {isMounted ? (
            <Tabs value={featuredStoreTab} onValueChange={setFeaturedStoreTab} className="w-full" dir={lang === "ar" ? "rtl" : "ltr"}>
              <div className="flex flex-col md:flex-row justify-between items-center mb-12 gap-8">
                <div className="flex items-center gap-6">
                  <div className="p-3 bg-secondary rounded-2xl">
                    <ShoppingBag className="w-6 h-6 text-[#0066FF]" />
                  </div>
                  <div>
                    <h2 className="text-2xl md:text-5xl font-medium text-foreground tracking-tight">
                      {lang === "ar" ? "متجر" : "Featured"} <span className="text-[#0066FF]">{lang === "ar" ? "نكسيت" : "Store"}</span>
                    </h2>
                  </div>
                </div>

                <div className="flex items-center gap-2 md:gap-6 bg-secondary p-1 rounded-full border border-border backdrop-blur-md w-full md:w-auto relative">
                  <div
                    ref={homeCategoriesScrollRef}
                    className="w-full overflow-x-auto flex items-center scroll-smooth [direction:ltr] [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
                  >
                    <TabsList
                      className={`bg-transparent border-none h-auto p-0 flex gap-1 min-w-max ${isAr ? "flex-row-reverse" : "flex-row"}`}
                    >
                      {storeTabs.map(tab => (
                        <TabsTrigger key={`trigger-${tab.id}`} value={tab.id} className="rounded-full px-4 md:px-6 py-2.5 text-xs md:text-sm font-medium data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-muted-foreground hover:bg-accent hover:text-foreground transition-all">
                          {lang === "ar" ? tab.labelAr : tab.labelEn}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </div>
                  <div className="flex items-center gap-1 md:gap-2 border-s border-border ps-2 md:ps-4 pe-1 md:pe-2 shrink-0">
                    <button
                      type="button"
                      aria-label={lang === "ar" ? "تمرير التصنيفات" : "Scroll categories"}
                      onClick={() => scrollCategoryStrip(homeCategoriesScrollRef.current, isAr ? 1 : -1)}
                      className="p-2 rounded-full hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
                    >
                      <ChevronLeft className={`w-5 h-5 ${isAr ? "rotate-180" : ""}`} />
                    </button>
                    <button
                      type="button"
                      aria-label={lang === "ar" ? "تمرير التصنيفات" : "Scroll categories"}
                      onClick={() => scrollCategoryStrip(homeCategoriesScrollRef.current, isAr ? -1 : 1)}
                      className="p-2 rounded-full hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
                    >
                      <ChevronRight className={`w-5 h-5 ${isAr ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                </div>
              </div>

              {storeTabs.filter((tab) => tab.id === featuredStoreTab).map((tab) => (
                <TabsContent key={tab.id} value={tab.id} className="mt-0 outline-none focus:outline-none">
                  <div className="relative">
                    <div
                      id={`products-carousel-${tab.id}`}
                      data-featured-carousel={tab.id}
                      onScroll={(event) => updateFeaturedProgress(event.currentTarget)}
                      className="flex gap-4 md:gap-6 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-8 pt-4 px-4 -mx-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
                    >
                      {isProductsLoading ? (
                        [1, 2, 3, 4].map((n) => (
                          <div key={n} className="w-[240px] md:w-[280px] aspect-square bg-card animate-pulse rounded-4xl snap-start shrink-0 flex-none" />
                        ))
                      ) : products.filter(tab.filter).length === 0 ? (
                        <div className="w-full py-20 text-center text-muted-foreground/70">
                          {lang === 'ar' ? 'لا توجد منتجات حالياً' : 'No products found'}
                        </div>
                      ) : products.filter(tab.filter).map((product, i) => (
                        <motion.div
                          key={product.id}
                          initial={{ opacity: 0, scale: 0.9 }}
                          whileInView={{ opacity: 1, scale: 1 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.3, delay: i * 0.1 }}
                          className="w-[240px] md:w-[280px] group relative bg-card rounded-2xl md:rounded-4xl overflow-hidden border border-border hover:border-[#0066FF]/30 transition-all duration-500 flex flex-col snap-start shrink-0 flex-none"
                        >
                          <Link href={`/store/${product.id}`} className="relative aspect-square w-full overflow-hidden block">
                            {product.image ? (
                              <Image unoptimized={typeof product.image === "string" && product.image.startsWith("http")} src={product.image} alt={lang === "ar" ? product.nameAr || product.name : product.name} fill sizes="(max-width: 768px) 50vw, 280px" onError={(e) => { e.currentTarget.src = "/placeholder.svg" }} className="object-cover group-hover:scale-110 transition-transform duration-1000 opacity-80 group-hover:opacity-100" />
                            ) : (
                              <div className="absolute inset-0 bg-card flex items-center justify-center">
                                <ShoppingBag className="w-12 h-12 text-zinc-800 dark:text-muted-foreground" />
                              </div>
                            )}
                            <div className="absolute top-2 md:top-4 inset-s-2 md:inset-s-4">
                              <span className="px-2 py-0.5 md:px-3 md:py-1 bg-primary rounded-full text-[7px] md:text-[9px] uppercase font-bold text-primary-foreground shadow-lg">
                                 {categoryBadgeLabel(product.category)}
                              </span>
                            </div>
                            
                          </Link>
                          {/* R2 (A2-10, A2-17): actions live outside
                              the product link, are labelled, show on
                              focus and touch, and meet a 40px target. */}
                          <div className="absolute top-2 md:top-4 inset-e-2 md:inset-e-4 flex flex-col gap-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-all duration-300 z-10">
                              <button
                                  type="button"
                                  onClick={() => toggleHomeFavorite(product.id)}
                                  aria-label={homeFavorites.includes(product.id) ? t("common.remove_from_favorites") : t("common.add_to_favorites")}
                                  aria-pressed={homeFavorites.includes(product.id)}
                                  className={`min-h-10 min-w-10 flex items-center justify-center backdrop-blur-md border rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 ${homeFavorites.includes(product.id) ? "bg-primary border-primary text-primary-foreground" : "bg-card/80 border-border text-foreground hover:bg-primary hover:border-primary hover:text-primary-foreground"}`}
                              >
                                  <Heart className={`w-4 h-4 ${homeFavorites.includes(product.id) ? "fill-current" : ""}`} />
                              </button>
                              <button
                                  type="button"
                                  onClick={() => shareHomeProduct(product.id)}
                                  aria-label={t("common.share")}
                                  className="min-h-10 min-w-10 flex items-center justify-center bg-card/80 backdrop-blur-md border border-border rounded-full text-foreground hover:bg-[#0066FF] hover:border-[#0066FF] hover:text-primary-foreground transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                              >
                                  <Share2 className="w-4 h-4" />
                              </button>
                          </div>

                          <div className="p-3 md:p-5 flex flex-col grow justify-between text-start">
                            <div>
                                <Link href={`/store/${product.id}`}>
                                    <h3 className="text-sm md:text-base font-medium text-foreground mb-2 line-clamp-1 hover:text-[#0066FF] transition-colors">
                                        {lang === "ar" ? product.nameAr || product.name : product.name}
                                    </h3>
                                </Link>
                            </div>

                            <div className="flex flex-col mt-3 gap-3">
                              <div className="flex items-center gap-2">
                                <span className="text-lg md:text-xl font-bold text-foreground tracking-tight">{product.discountPrice || product.price} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                                {product.discountPrice && (
                                    <span className="text-xs md:text-sm text-muted-foreground/70 line-through">{product.price} {lang === 'ar' ? 'ج.م' : 'EGP'}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 w-full">
                                <Button asChild size="sm" variant="outline" className="flex-1 rounded-full border-border h-8 md:h-9 text-[11px] md:text-xs hover:bg-white hover:border-white hover:text-[#0066FF] dark:hover:bg-white dark:hover:text-[#0066FF] transition-all">
                                  <Link href={`/store/${product.id}`}>
                                    {lang === "ar" ? "عرض" : "View"}
                                  </Link>
                                </Button>
                                {!product.stock || product.stock <= 0 ? (
                                  <Button size="sm" disabled className="flex-1">
                                    {lang === "ar" ? "نفذت الكمية" : "Out of Stock"}
                                  </Button>
                                ) : (
                                  <Button asChild size="sm">
                                    <Link href={`/store/checkout?buyNowId=${encodeURIComponent(product.id)}&qty=1`} className="flex-1">
                                      {lang === "ar" ? "شراء" : "Buy"}
                                    </Link>
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          ) : (
            <div className="w-full space-y-12">
              <div className="flex flex-col md:flex-row justify-between items-center gap-8">
                <div className="flex items-center gap-6">
                  <div className="w-12 h-12 bg-secondary rounded-2xl animate-pulse" />
                  <div className="w-48 h-10 bg-secondary rounded-xl animate-pulse" />
                </div>
                <div className="w-64 h-12 bg-secondary rounded-full animate-pulse" />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="aspect-square bg-secondary animate-pulse rounded-4xl" />
                ))}
              </div>
            </div>
          )}

          <div className="mt-10 flex justify-center px-4">
            <div
              role="slider"
              tabIndex={0}
              aria-label={lang === "ar" ? "\u062A\u0642\u062F\u0645\u0020\u062A\u0645\u0631\u064A\u0631\u0020\u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A" : "Featured products scroll progress"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(featuredProgress.progress * 100)}
              data-featured-progress-track
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                handleFeaturedTrackPointer(event)
              }}
              onPointerMove={(event) => {
                if (event.buttons & 1) handleFeaturedTrackPointer(event)
              }}
              onKeyDown={handleFeaturedTrackKey}
              className="relative h-1 w-48 max-w-full cursor-pointer touch-none rounded-full bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <div
                data-featured-progress-thumb
                data-progress={featuredProgress.progress.toFixed(3)}
                className="absolute top-0 h-1 rounded-full bg-[#0066FF]"
                style={{ width: `${featuredProgress.thumbWidth}%`, insetInlineStart: `${featuredProgress.offset}%` }}
              />
            </div>
          </div>

          {/* View All Store CTA */}
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="mt-16 p-6 md:p-8 border border-border bg-secondary backdrop-blur-sm rounded-4xl flex flex-col md:flex-row justify-between items-center gap-6"
          >
            <h3 className="text-xl md:text-2xl font-medium text-foreground tracking-tight text-center md:text-start">
              {lang === "ar" ? "دعنا نلقي نظرة على" : "Let's Have a Look at"} <span className="text-[#0066FF]">{lang === "ar" ? "متجرنا" : "Our Store"}</span>
            </h3>
            <Button asChild size="lg">
              <Link href="/store" className="w-full md:w-auto">
                {lang === "ar" ? "رؤية المزيد" : "See More"}
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>



      {/* Why Hire Me Section (Reference: Why You Hire Me) */}
      <section className="relative z-20 py-16 md:py-32 px-4 md:px-6 lg:px-24 bg-card/40 overflow-hidden">
        <div className="flex flex-col lg:flex-row items-center gap-12 md:gap-20">
          <div className="relative w-full max-w-sm md:max-w-md lg:w-1/2 mx-auto">

            {/* Floating Elements */}
            <motion.div
              animate={{ y: [-15, 15] }}
              transition={{ repeat: Infinity, duration: 3, repeatType: "reverse", ease: "easeInOut" }}
              className="absolute top-10 -right-4 md:right-10 z-20 bg-[#0066FF] p-3 md:p-4 rounded-xl md:rounded-2xl shadow-[0_0_30px_rgba(0,102,255,0.4)]"
            >
              <ShieldCheck className="w-6 h-6 md:w-8 md:h-8 text-primary-foreground" />
            </motion.div>

            <motion.div
              animate={{ y: [15, -15] }}
              transition={{ repeat: Infinity, duration: 3.5, repeatType: "reverse", ease: "easeInOut", delay: 1 }}
              className="absolute bottom-10 md:bottom-20 -left-4 md:left-4 z-20 bg-card border border-border p-4 md:p-5 rounded-2xl md:rounded-3xl shadow-2xl"
            >
              <Server className="w-8 h-8 md:w-10 md:h-10 text-[#0066FF]" />
            </motion.div>

            <motion.div
              animate={{ scale: [0.9, 1.1], opacity: [0.5, 1] }}
              transition={{ repeat: Infinity, duration: 4, repeatType: "reverse", ease: "easeInOut" }}
              className="absolute top-1/2 -left-4 md:-left-6 z-20 bg-white dark:bg-card p-2 md:p-3 rounded-full shadow-xl"
            >
              <Cloud className="w-5 h-5 md:w-6 md:h-6 text-foreground" />
            </motion.div>

            <div className="relative z-10 w-full aspect-square rounded-full overflow-hidden border-4 md:border-8 border-border shadow-2xl group">
              <Image src="/The-Nexit-Story.jpg" alt={lang === "ar" ? "قصة نكسيت" : "The Nexit Story"} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover group-hover:scale-110 transition-transform duration-1000" />
              <div className="absolute inset-0 bg-linear-to-tr from-[#0066FF]/20 to-transparent mix-blend-overlay"></div>
            </div>
            {/* Decorative Light Blue Circle Background */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-[#0066FF]/10 rounded-full blur-[60px] md:blur-[100px] pointer-events-none" />
            <div className="absolute -bottom-10 -right-10 w-40 md:w-64 h-40 md:h-64 bg-[#0066FF]/20 rounded-full blur-[60px] md:blur-[80px] hidden md:block pointer-events-none" />
          </div>

          <div className="lg:w-1/2 text-center lg:text-start w-full">
            <div className="flex items-center justify-center lg:justify-start gap-2 mb-4 text-[#0066FF] font-bold uppercase tracking-[0.3em] text-[10px] md:text-xs">
              <Sparkles className="w-4 h-4" />
              {lang === "ar" ? "لماذا نكسيت؟" : "Why Choose Nexit?"}
            </div>
            <h2 className="text-2xl md:text-4xl lg:text-5xl font-medium mb-6 md:mb-8 leading-tight">
              {lang === "ar" ? "شريكك في " : "Your Partner in "} <span className="text-[#0066FF]">{lang === "ar" ? "التحول الرقمي" : "Digital Transformation"}</span>
            </h2>
            <p className="text-muted-foreground/70 text-sm md:text-lg mb-10 md:mb-12 leading-relaxed">
              {t("why_us.description")}
            </p>

            <div className="grid grid-cols-2 gap-6 md:gap-10 mb-10 md:mb-12">
              <div className="flex flex-col items-center lg:items-start">
                <p className="text-3xl md:text-4xl font-light text-foreground mb-2">50+</p>
                <p className="text-[9px] md:text-[10px] text-muted-foreground/70 font-bold uppercase tracking-widest">{t("why_us.metrics.projects")}</p>
              </div>
              <div className="flex flex-col items-center lg:items-start">
                <p className="text-3xl md:text-4xl font-light text-foreground mb-2">10+</p>
                <p className="text-[9px] md:text-[10px] text-muted-foreground/70 font-bold uppercase tracking-widest">{t("why_us.metrics.experience")}</p>
              </div>
            </div>

            {/* About Us CTA (Replacing the button) */}
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="mt-8 p-6 md:p-8 border border-border bg-secondary backdrop-blur-sm rounded-4xl flex flex-col md:flex-row justify-between items-center gap-6"
            >
              <h3 className="text-xl font-medium text-foreground tracking-tight text-center md:text-start lg:text-lg xl:text-xl">
                {lang === "ar" ? "تعرف أكثر على" : "Learn More About"} <span className="text-[#0066FF]">{lang === "ar" ? "هوية نكسيت" : "Nexit Identity"}</span>
              </h3>
              <Button asChild size="lg">
                <Link href="/about/nexit-land" className="w-full md:w-auto">
                  {lang === "ar" ? "عن الشركة" : "About Company"}
                </Link>
              </Button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Moving Marquee (Inter-section decoration) */}
            <div className="relative z-20 bg-[#0066FF] py-6 overflow-hidden -rotate-2 -mx-10 shadow-none dark:shadow-2xl">
        <div className="flex gap-20 animate-marquee whitespace-nowrap">
          {[...techIcons, ...techIcons, ...techIcons].map((item, i) => (
            <div key={i} className="flex items-center gap-4 text-foreground font-black text-2xl uppercase tracking-[0.2em] italic">
              <span>{lang === "ar" ? item.arName : item.name}</span>
              <Star className="fill-white w-6 h-6" />
            </div>
          ))}
        </div>
      </div>

      {/* Experience Section (Reference: My Work Experience) */}
      <section className="relative z-20 py-16 md:py-32 px-4 md:px-6 lg:px-24 mt-12 md:mt-24 overflow-hidden">
        {/* Animated Background */}
        <div className="absolute inset-[-50%] pointer-events-none -z-10 flex items-center justify-center">
          <motion.div
            animate={{
              rotate: [0, 360],
              scale: [1, 1.1, 1],
            }}
            transition={{
              duration: 25,
              repeat: Infinity,
              ease: "linear"
            }}
            className="w-[80vw] h-[80vw] max-w-[800px] max-h-[800px] bg-linear-to-r from-[#0066FF]/20 via-[#0066FF]/10 to-transparent rounded-full blur-[100px]"
          />
        </div>

        <div className="text-center mb-16 md:mb-24 relative z-10">
          <h2 className="text-2xl md:text-5xl font-medium mb-4">
            {lang === "ar" ? "مسيرتنا" : "Our Journey"} & <span className="text-[#0066FF]">{lang === "ar" ? "خبراتنا" : "Expertise"}</span>
          </h2>
          {/* journey controls - mobile only */}
          <div className="flex md:hidden items-center justify-center gap-4 mt-6">
            <button
              type="button"
              aria-label={lang === "ar" ? "تمرير المسيرة" : "Scroll journey"}
              onClick={() => scrollJourney(lang === "ar" ? "right" : "left")}
              className="p-3 rounded-full border border-border hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronLeft className="w-5 h-5 text-foreground" />
            </button>
            <button
              type="button"
              aria-label={lang === "ar" ? "تمرير المسيرة" : "Scroll journey"}
              onClick={() => scrollJourney(lang === "ar" ? "left" : "right")}
              className="p-3 rounded-full border border-border hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <ChevronRight className="w-5 h-5 text-foreground" />
            </button>
          </div>
        </div>

        <div
          ref={journeyRef}
          className="max-w-4xl mx-auto flex flex-row md:flex-col gap-6 md:gap-16 relative overflow-x-auto md:overflow-visible pb-8 md:pb-0 snap-x snap-mandatory [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        >
          {/* Vertical Line on Desktop */}
          <div className="absolute left-[50%] top-0 bottom-0 w-px bg-muted hidden md:block" />
          {/* Horizontal Line on Mobile */}
          <div className="absolute left-0 right-0 top-[64px] h-px bg-muted block md:hidden pointer-events-none" />

          {(t("experience.items") as unknown as any[]).map((exp, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className={`flex flex-col md:flex-row items-center gap-4 md:gap-10 shrink-0 md:shrink w-[85vw] sm:w-[320px] md:w-full snap-center ${i % 2 !== 0 ? "md:flex-row-reverse" : ""}`}
            >
              <div className={`w-full md:flex-1 text-center flex items-end md:items-center justify-center h-[40px] md:h-auto ${i % 2 !== 0 ? "md:justify-start" : "md:justify-end"}`}>
                <p className={`text-lg font-bold text-[#0066FF] md:text-foreground ${i % 2 !== 0 ? "md:text-start" : "md:text-end"}`}>{exp.date}</p>
              </div>

              {/* Dot */}
              <div className="z-10 w-4 h-4 rounded-full bg-[#0066FF] border-4 border-border ring-4 ring-primary/10 shrink-0" />

              <div className={`w-full md:flex-1 px-4 md:px-0 text-center ${i % 2 !== 0 ? "md:text-end" : "md:text-start"}`}>
                <h3 className={`text-lg md:text-xl font-bold mb-2 md:mb-3`}>{exp.role}</h3>
                <p className={`text-muted-foreground/70 text-xs md:text-sm leading-relaxed`}>{exp.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Portfolio Slider (Reference: Portfolio Layout) */}
      <section className="relative z-20 pt-16 md:pt-32 pb-8 md:pb-16 px-4 md:px-6 lg:px-24">
        <div className="flex flex-col md:flex-row justify-between items-center mb-12 md:mb-24 gap-6 md:gap-8">
          <div className="flex items-center gap-6">
            <div className="p-3 bg-secondary rounded-2xl">
              <Star className="w-6 h-6 text-[#0066FF]" />
            </div>
            <div>
              <h2 className="text-2xl md:text-5xl font-medium text-foreground tracking-tight">
                {lang === "ar" ? "قصص" : "Our"} <span className="text-[#0066FF]">{lang === "ar" ? "نجاحنا" : "Success Stories"}</span>
              </h2>
            </div>
          </div>
          <Link href="/resources/case-studies" className="hidden md:flex items-center justify-center border-border rounded-full p-4 h-14 w-14 hover:bg-muted">
            <ArrowRight className={`${lang === "ar" ? "rotate-180" : ""}`} />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
          {Object.values(CASE_STUDIES_DATA).slice(0, 4).map((project, i) => (
            <Link
              key={i}
              href={`/resources/case-studies/${project.slug}`}
              className="relative group rounded-2xl md:rounded-3xl overflow-hidden bg-card aspect-square shadow-none dark:shadow-2xl cursor-pointer border border-border hover:border-[#0066FF]/30 transition-all"
            >
              <Image
                src={project.logo}
                alt={project.partner}
                fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                className="object-cover group-hover:scale-110 transition-all duration-1000 opacity-90 group-hover:opacity-100"
              />
              <div className="absolute inset-0 bg-linear-to-t from-card/80 via-transparent to-transparent opacity-90 transition-opacity duration-500" />

              {/* Top Right Action Button */}
              <div className={`absolute top-3 md:top-6 ${lang === "ar" ? "left-3 md:left-6" : "right-3 md:right-6"} opacity-0 group-hover:opacity-100 translate-y-4 group-hover:translate-y-0 transition-all duration-500 z-10`}>
                <div className="p-2 md:p-3 rounded-full bg-primary text-primary-foreground shadow-2xl hover:scale-110 active:scale-95 transition-transform">
                  <ArrowUpRight className={`w-3 h-3 md:w-4 md:h-4 ${lang === "ar" ? "-scale-x-100" : ""}`} />
                </div>
              </div>

              <div className={`absolute bottom-3 md:bottom-8 ${lang === "ar" ? "right-3 md:right-8 text-right" : "left-3 md:left-8 text-left"} ${lang === "ar" ? "left-3 md:left-8" : "right-3 md:right-8"} z-10`}>
                <span className={`bg-primary text-primary-foreground px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[7px] md:text-[9px] uppercase font-black mb-1.5 md:mb-3 inline-block shadow-lg`}>
                  {project.cat}
                </span>
                <h3 className="text-xs sm:text-sm md:text-xl lg:text-2xl font-black text-foreground leading-tight md:leading-snug">
                  {project.partner}
                </h3>
              </div>
            </Link>
          ))}
        </div>

        {/* View All Portfolio CTA (Mobile Only) */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="mt-8 p-6 md:p-8 border border-border bg-secondary backdrop-blur-sm rounded-4xl flex md:hidden flex-col items-center gap-6"
        >
          <h3 className="text-xl font-medium text-foreground tracking-tight text-center">
            {lang === "ar" ? "دعنا نلقي نظرة على" : "Let's Have a Look at"} <span className="text-[#0066FF]">{lang === "ar" ? "أعمالنا" : "Our Projects"}</span>
          </h3>
          <Button asChild size="lg">
            <Link href="/resources/case-studies" className="w-full">
              {lang === "ar" ? "رؤية المزيد" : "See More"}
            </Link>
          </Button>
        </motion.div>
      </section>

      {/* Client Logos Marquee */}
      <section className="relative z-20 py-20 bg-background border-y border-border overflow-hidden">
        <div className="text-center mb-12">
          <p className="text-muted-foreground/70 uppercase tracking-widest text-xs font-bold">{lang === "ar" ? "شركاء النجاح الموثوق بهم" : "Trusted by industry leaders"}</p>
        </div>

        {/* Shadow Overlays for fade effect */}
        <div className="absolute left-0 top-0 bottom-0 w-32 bg-linear-to-r from-background to-transparent z-10 pointer-events-none" />
        <div className="absolute right-0 top-0 bottom-0 w-32 bg-linear-to-l from-background to-transparent z-10 pointer-events-none" />

        <div className="flex gap-32 animate-marquee whitespace-nowrap opacity-60 hover:opacity-100 transition-opacity duration-500">
          {[
            { name: "Albkht Company", src: "/partners/Albkht-company.jpg" },
            { name: "Hainan Soliman", src: "/partners/Hainan-Soliman.jpg" },
            { name: "Vesper Group", src: "/partners/Vesper group.jpg" },
            { name: "Viva Egypt Travel", src: "/partners/Viva egypttravel.jpg" },
            { name: "Arkan", src: "/partners/arkan.jpg" },
            { name: "Onestaeg Hurghada", src: "/partners/onestaeg hurghada.jpg" },
            { name: "Pencil", src: "/partners/pencil.jpg" },
            { name: "Pioneer Construction", src: "/partners/pioneer construction.jpg" },
            { name: "Taxidia", src: "/partners/taxidia.jpg" },
            { name: "Withinsky", src: "/partners/withinsky.jpg" },
            { name: "Rivoli Suites", src: "/partners/rivoli-suites.jpg" },
            { name: "Rivoli Spa", src: "/partners/rivoli-spa.jpg" },
          ].map((logo, i) => (
            <div key={i} className="flex items-center justify-center shrink-0">
              <Image
                src={logo.src}
                alt={logo.name}
                width={320}
                height={128}
                className="h-24 md:h-32 w-auto object-contain grayscale hover:grayscale-0 transition-all duration-500 brightness-125"
              />
            </div>
          ))}
          {/* Double for continuous marquee */}
          {[
            { name: "Albkht Company", src: "/partners/Albkht-company.jpg" },
            { name: "Hainan Soliman", src: "/partners/Hainan-Soliman.jpg" },
            { name: "Vesper Group", src: "/partners/Vesper group.jpg" },
            { name: "Viva Egypt Travel", src: "/partners/Viva egypttravel.jpg" },
            { name: "Arkan", src: "/partners/arkan.jpg" },
            { name: "Onestaeg Hurghada", src: "/partners/onestaeg hurghada.jpg" },
            { name: "Pencil", src: "/partners/pencil.jpg" },
            { name: "Pioneer Construction", src: "/partners/pioneer construction.jpg" },
            { name: "Taxidia", src: "/partners/taxidia.jpg" },
            { name: "Withinsky", src: "/partners/withinsky.jpg" },
            { name: "Rivoli Suites", src: "/partners/rivoli-suites.jpg" },
            { name: "Rivoli Spa", src: "/partners/rivoli-spa.jpg" },
          ].map((logo, i) => (
            <div key={i + 12} className="flex items-center justify-center shrink-0">
              <Image
                src={logo.src}
                alt={logo.name}
                width={320}
                height={128}
                className="h-24 md:h-32 w-auto object-contain grayscale hover:grayscale-0 transition-all duration-500 brightness-125"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials (Reference: Testimonials) */}
      <section className="relative z-20 py-16 md:py-32 px-4 md:px-6 lg:px-24 bg-card/60 text-center overflow-hidden">
        {/* Animated Background Quote Icon */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none -translate-y-12">
          <motion.div
            animate={{
              y: [-15, 15, -15],
              rotate: [-5, 5, -5],
              scale: [0.95, 1.05, 0.95],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <Quote className="w-40 h-40 md:w-64 md:h-64 text-muted-foreground/10 fill-muted-foreground/10" />
          </motion.div>
        </div>

        <div className="relative z-10 mb-12 md:mb-20">
          <h2 className="text-2xl md:text-6xl font-medium mb-4 md:mb-6">
            {lang === "ar" ? "آراء " : "Partner "} <span className="text-[#0066FF]">{lang === "ar" ? "شركائنا" : "Feedback"}</span>
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg leading-relaxed">
            {t("testimonials.description")}
          </p>
        </div>

        <div
          className="relative h-[800px] overflow-hidden flex flex-col items-center"
          style={{
            maskImage: "linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent, black 10%, black 90%, transparent)",
          }}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 w-full max-w-7xl mx-auto px-4 h-[150%]">
            {[0, 1, 2].map((colIndex) => {
              const columnTestimonials = [
                { id: 1, text: lang === "ar" ? "نكسيت نظمت لنا سيرفرات الحجز وربطت شبكات الفندق بالكامل. السرعة والأمان بقوا ممتازين، وخدمة العملاء معانا على مدار الساعة." : "Nexit organized our booking servers and interconnected the entire hotel's networks. Speed and security are now excellent with 24/7 support.", name: lang === "ar" ? "محمد طارق" : "Mohamed Tarek", role: lang === "ar" ? "مدير الـ IT، ريفولي سويتس" : "IT Manager, Rivoli Suites" },
                { id: 2, text: lang === "ar" ? "السيرفرات عندنا كانت بتقع وقت المواسم السياحية، لكن بعد شغل نكسيت، السيستم مستقر جداً ومبيقعش تحت أي ضغط مهما كان عداد الحجوزات." : "Our servers used to crash during peak tourist seasons, but after Nexit's work, the system is rock solid and doesn't fail under pressure.", name: lang === "ar" ? "ياسمين عادل" : "Yasmine Adel", role: lang === "ar" ? "مدير العمليات، فيفا إيجيبت" : "Operations Manager, Viva Egypt" },
                { id: 3, text: lang === "ar" ? "نقلنا كل بياناتنا وقاعدة عملاء المقاولات على أنظمة سحابية مؤمنة عن طريق نكسيت. الدعم التقني بتاعهم ممتاز وسريع جداً." : "We moved all our construction project data to secure cloud systems through Nexit. Their technical support is fast and excellent.", name: lang === "ar" ? "كريم نبيل" : "Kareem Nabil", role: lang === "ar" ? "مدير المشروعات، بايونير للمقاولات" : "Project Manager, Pioneer Construction" },
                { id: 4, text: lang === "ar" ? "ربطنا أكتر من 5 فروع ببعض عن طريق شبكات مقفولة وآمنة. شغل نكسيت محترف ووفر علينا وقت ومجهود كبير في إدارة الشركة." : "We connected over 5 branches together via closed, highly secure networks. Nexit's work is professional and saved us time.", name: lang === "ar" ? "هشام فوزي" : "Hisham Fawzy", role: lang === "ar" ? "رئيس التكنولوجيا، فيسبر جروب" : "Head of IT, Vesper Group" },
                { id: 5, text: lang === "ar" ? "تجهيز الكاميرات وأنظمة الحماية في الفندق تم بأعلى جودة. فريق نكسيت فنيين فاهمين شغلهم وتوريداتهم دايماً في الميعاد." : "The installation of cameras and security systems in our hotels was done with top quality. Nexit's team delivers on time.", name: lang === "ar" ? "رانيا محمود" : "Rania Mahmoud", role: lang === "ar" ? "مشرف الـ IT، أونستيج الغردقة" : "IT Supervisor, Onestaeg Hurghada" },
                { id: 6, text: lang === "ar" ? "أجهزة الكمبيوتر والسيرفرات اللي استلمناها من نكسيت شغالة بكفاءة عالية في كل فروعنا. فريقهم متميز في الاستجابة للأعطال." : "The computers and servers we received from Nexit operate with high efficiency across all our branches. Their response time is great.", name: lang === "ar" ? "عمرو صلاح" : "Amr Salah", role: lang === "ar" ? "مسؤول الشبكات، أركان" : "Network Admin, Arkan" },
                { id: 7, text: lang === "ar" ? "أنظمة السبا والويلنس عندنا بقت ذكية وبسيطة في إدارتها بفضل حلول نكسيت التقنية، فعلاً نقلوا التجربة لمستوى تاني." : "Our Spa & Wellness systems became smart and simple to manage thanks to Nexit's tech solutions. Truly next level.", name: lang === "ar" ? "ليلى سليم" : "Layla Selim", role: lang === "ar" ? "مديرة العمليات، ريفولي سبا" : "Operations Director, Rivoli Spa" },
                { id: 8, text: lang === "ar" ? "استلمنا أجهزة لابتوب ووركس تيشن احترافية من نكسيت لمصممينا. الأداء جبار والتوريد كان في وقت قياسي." : "We received pro laptops and workstations from Nexit for our designers. The performance is massive and delivery was fast.", name: lang === "ar" ? "أحمد مراد" : "Ahmed Mourad", role: lang === "ar" ? "المدير الإبداعي، بنسل" : "Creative Director, Pencil" },
                { id: 9, text: lang === "ar" ? "نكسيت قدموا لنا حلول أتمتة لعملياتنا التجارية وفرت علينا 40% من الوقت الضايع في المعاملات اليدوية. احترافية عالية." : "Nexit provided automation solutions that saved 40% of manual processing time. High professionalism.", name: lang === "ar" ? "سامح البخت" : "Sameh Albkht", role: lang === "ar" ? "المدير العام، شركة البخت" : "General Manager, Albkht Co." },
                { id: 10, text: lang === "ar" ? "بفضل البنية التحتية اللي صممتها نكسيت، منصة الحجز بتاعتنا بقت بتستوعب آلاف الزوار في نفس اللحظة بدون أي تأخير." : "Thanks to Nexit's infrastructure, our travel platform handles thousands of concurrent users with zero lag.", name: lang === "ar" ? "هاني سليمان" : "Hani Soliman", role: lang === "ar" ? "مؤسس، هاينان سليمان" : "Founder, Hainan Soliman" },
                { id: 11, text: lang === "ar" ? "دعم نكسيت التقني لمنظومة الشحن واللوجستيات عندنا كان هو المفتاح للتوسع في أكتر من مدينة بسرعة وكفاءة هائلة." : "Nexit's technical support for our shipping systems was key to expanding across multiple cities efficiently.", name: lang === "ar" ? "محمود عزمي" : "Mahmoud Azmy", role: lang === "ar" ? "مدير اللوجيستيات، تاكسيديا" : "Logistics Manager, Taxidia" },
                { id: 12, text: lang === "ar" ? "تعاوننا مع نكسيت في تطوير أنظمة المراقبة الذكية أعطانا راحة بال كاملة بخصوص أمن مقراتنا وفروعنا." : "Teaming up with Nexit for smart surveillance gave us complete peace of mind regarding our facility security.", name: lang === "ar" ? "نور الدين" : "Nour El-Din", role: lang === "ar" ? "رئيس الأمن، ويذ إن سكاي" : "Security Lead, Within Sky" },
              ];

              // Variations per column without breaking hydration (Math.random causes mismatches)
              const displayTestimonials = [...columnTestimonials.slice(colIndex), ...columnTestimonials.slice(0, colIndex)];

              return (
                <motion.div
                  key={colIndex}
                  animate={{
                    y: colIndex % 2 === 0 ? ["-50%", "0%"] : ["0%", "-50%"],
                  }}
                  transition={{
                    repeat: Infinity,
                    duration: 30 + (colIndex * 5), // slightly different speeds
                    ease: "linear",
                  }}
                  className="flex flex-col gap-6 lg:gap-8 pt-10"
                >
                  {[...displayTestimonials, ...displayTestimonials].map((testimonial, i) => (
                    <div
                      key={i}
                      className="p-8 rounded-4xl bg-card border border-border shadow-xl hover:border-[#0066FF]/30 transition-colors"
                    >
                      <p className="text-sm md:text-base text-muted-foreground leading-relaxed mb-8">
                        {testimonial.text}
                      </p>
                      <div>
                        <p className="font-bold text-foreground text-base">{testimonial.name}</p>
                        <p className="text-xs text-muted-foreground/70">{testimonial.role}</p>
                      </div>
                    </div>
                  ))}
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Blog Section (Reference: Blog Post) */}
      <section className="relative z-20 py-16 md:py-32 px-4 md:px-6 lg:px-24">
        <div className="flex flex-col md:flex-row justify-between items-center mb-12 md:mb-24 gap-6 md:gap-8">
          <div className="flex items-center gap-6">
            <div className="p-3 bg-secondary rounded-2xl">
              <Star className="w-6 h-6 text-[#0066FF]" />
            </div>
            <div>
              <h2 className="text-2xl md:text-5xl font-medium text-foreground tracking-tight">
                {lang === "ar" ? "أحدث" : "Latest"} <span className="text-[#0066FF]">{lang === "ar" ? "المقالات" : "Insights"}</span>
              </h2>
            </div>
          </div>
          <Link href="/resources/tech-insights" className="hidden md:block text-xs font-black uppercase tracking-widest border-b border-white hover:text-muted-foreground transition-colors">
            {isAr ? "جميع المقالات" : "View All Insights"}
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
          {Object.values(ARTICLES_CONTENT).slice(0, 4).map((article, i) => (
            <Link key={i} href={`/resources/tech-insights/${article.slug}`} className="group block">
              <motion.div whileHover={{ y: -10 }}>
                <div className="relative aspect-square rounded-2xl md:rounded-4xl overflow-hidden mb-3 md:mb-8 border border-border bg-card shadow-xl group-hover:border-[#0066FF]/30 transition-all">
                  <Image src={article.image} alt={isAr ? article.title_ar : article.title_en} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover group-hover:scale-110 transition-transform duration-1000 opacity-90 group-hover:opacity-100" />
                  <div className="absolute inset-0 bg-linear-to-t from-card/80 via-transparent to-transparent opacity-90 transition-opacity duration-500" />
                  <div className="absolute top-3 md:top-6 left-3 md:left-6 flex flex-col gap-2 z-10">
                    <span className="bg-primary text-primary-foreground px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[7px] md:text-[9px] uppercase font-bold w-fit shadow-lg">{article.cat}</span>
                  </div>
                  <div className={`absolute bottom-3 md:bottom-6 z-10 ${lang === "ar" ? "left-3 md:left-6" : "right-3 md:right-6"}`}>
                    <div className="p-2 md:p-3 rounded-full bg-primary text-primary-foreground shadow-2xl group-hover:bg-primary/90 transition-colors">
                      <ArrowUpRight className={`w-3 h-3 md:w-4 md:h-4 ${lang === "ar" ? "-scale-x-100" : ""}`} />
                    </div>
                  </div>
                </div>
                <p className="text-[8px] md:text-[10px] text-muted-foreground/70 uppercase font-black tracking-widest mb-1.5 md:mb-4">{article.date} • {article.readTime}</p>
                <h3 className={`text-xs sm:text-sm md:text-xl font-bold group-hover:text-[#0066FF] transition-colors leading-tight md:leading-tight line-clamp-2 ${lang === "ar" ? "text-right" : "text-left"}`}>
                  {isAr ? article.title_ar : article.title_en}
                </h3>
              </motion.div>
            </Link>
          ))}
        </div>

        {/* View All Blog CTA (Mobile Only) */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="mt-8 p-6 md:p-8 border border-border bg-secondary backdrop-blur-sm rounded-4xl flex md:hidden flex-col items-center gap-6"
        >
          <h3 className="text-xl font-medium text-foreground tracking-tight text-center">
            {lang === "ar" ? "دعنا نلقي نظرة على" : "Let's Have a Look at"} <span className="text-[#0066FF]">{lang === "ar" ? "مقالاتنا" : "Our Articles"}</span>
          </h3>
          <Button asChild size="lg">
            <Link href="/resources/tech-insights" className="w-full">
              {lang === "ar" ? "رؤية المزيد" : "See More"}
            </Link>
          </Button>
        </motion.div>
      </section>

      {/* NexBot AI Section */}
      <NexBotAI />
    </main >
  )
}
