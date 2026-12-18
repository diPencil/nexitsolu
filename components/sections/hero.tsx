"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { useLanguage } from "@/lib/i18n/i18n-context"
import { Button } from "@/components/ui/actions/button"

export function HeroSection() {
  const { lang, t } = useLanguage()
  const isAr = lang === "ar"
  const [showVideo, setShowVideo] = useState(false)
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)")
    const update = () => setShowVideo(motion.matches)
    update()
    motion.addEventListener("change", update)
    return () => motion.removeEventListener("change", update)
  }, [])


  return (
    <section className="nexit-hero relative isolate overflow-hidden text-white">
      <div aria-hidden="true" className="relative h-[clamp(13rem,31svh,19rem)] lg:h-[clamp(15rem,20vw,25rem)]">
        {showVideo ? (
          <video
            className="nexit-hero-light"
            src="/pylon-hero.mp4"
            poster="/hero-light.webp"
            autoPlay
            muted
            loop
            playsInline
            onError={() => setShowVideo(false)}
          />
        ) : (
          <div className="nexit-hero-light" />
        )}
      </div>

      <div className="relative grid items-end gap-6 px-5 pb-9 pt-5 sm:px-6 lg:grid-cols-[7fr_5fr] lg:gap-8">
        <div className="min-w-0">
          <p className={isAr ? "mb-4 text-sm font-medium" : "mb-5 font-mono text-xs font-medium uppercase tracking-[0.09em]"}>
            {t("hero.status")}
          </p>
          <h1 className={isAr
            ? "max-w-[22ch] text-balance text-[clamp(2.1rem,4vw,4rem)] font-medium leading-[1.22]"
            : "max-w-[18ch] text-balance text-[clamp(2.65rem,5vw,5.5rem)] font-medium leading-none tracking-[-0.055em]"}>
            {t("hero.title")}
          </h1>
        </div>

        <div className="min-w-0">
          <p className="max-w-[54ch] text-lg leading-snug lg:text-[clamp(1.125rem,1.53vw,1.625rem)] rtl:leading-relaxed">
            {t("hero.subheading")}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-4">
            <Button asChild size="lg">
              <Link href="/contact#contact-form">{t("hero.cta")}</Link>
            </Button>
            <Link href="/nexbot" className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/80 px-4 py-2 text-sm font-medium transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              {isAr ? "اسأل بوت نيكسيت" : "ASK NexIT BOT"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
