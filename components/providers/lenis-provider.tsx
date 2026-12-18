"use client"

import { useEffect, type ReactNode } from "react"
import Lenis from "lenis"

interface LenisProviderProps {
  children: ReactNode
}

export function LenisProvider({ children }: LenisProviderProps) {
  useEffect(() => {
    // R3 (A2-34): smooth scrolling is motion. When the user asks
    // the operating system for reduced motion, Lenis never
    // starts and native scrolling stays untouched. Changing the
    // preference live starts or stops it without a reload.
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    let lenis: Lenis | null = null
    let rafId = 0

    const start = () => {
      if (lenis || media.matches) return
      lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: "vertical",
        smoothWheel: true,
      })
      const raf = (time: number) => {
        lenis?.raf(time)
        rafId = requestAnimationFrame(raf)
      }
      rafId = requestAnimationFrame(raf)
    }
    const stop = () => {
      cancelAnimationFrame(rafId)
      lenis?.destroy()
      lenis = null
    }
    const onChange = () => (media.matches ? stop() : start())

    start()
    media.addEventListener("change", onChange)
    return () => {
      media.removeEventListener("change", onChange)
      stop()
    }
  }, [])

  return <>{children}</>
}
