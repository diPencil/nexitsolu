"use client"

import React, { createContext, useContext, useState, useEffect } from "react"
import en from "../../locales/en.json"
import ar from "../../locales/ar.json"

type Language = "en" | "ar"
type Translations = typeof en

interface LanguageContextProps {
    lang: Language
    setLang: (lang: Language) => void
    t: (key: string, variables?: Record<string, any>) => any
}

const LanguageContext = createContext<LanguageContextProps | undefined>(undefined)

const dictionaries = { en, ar }

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [lang, setLangState] = useState<Language>("en")

    useEffect(() => {
        // R2 (A2-12): the pre-paint script in the root layout has
        // already set html lang and dir from the cookie or
        // localStorage before first paint; adopt that value so
        // React state matches what the user already sees instead
        // of flipping from English after mount. Server-rendered
        // copy is still English until locale URLs exist; that
        // routing decision is the documented remainder.
        const painted = document.documentElement.lang
        if (painted === "ar" || painted === "en") {
            setLangState(painted)
            return
        }
        const savedLang = localStorage.getItem("nexit-lang") as Language
        if (savedLang && (savedLang === "en" || savedLang === "ar")) {
            setLangState(savedLang)
        } else if (typeof window !== "undefined") {
            const browserLang = navigator.language.split("-")[0]
            if (browserLang === "ar") setLangState("ar")
        }
    }, [])

    const setLang = (newLang: Language) => {
        setLangState(newLang)
        localStorage.setItem("nexit-lang", newLang)
        // Cookie mirror so the pre-paint script (and any future
        // server rendering) can read the choice before paint.
        document.cookie = `nexit-lang=${newLang}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
        document.documentElement.lang = newLang
        document.documentElement.dir = newLang === "ar" ? "rtl" : "ltr"
    }

    useEffect(() => {
        document.documentElement.lang = lang
        document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"
    }, [lang])

    const t = (path: string, variables?: Record<string, any>) => {
        let value = path.split(".").reduce((obj: any, key) => obj?.[key], dictionaries[lang]) || path
        if (typeof value === "string" && variables) {
            Object.entries(variables).forEach(([key, val]) => {
                value = value.split(`{{${key}}}`).join(String(val))
            })
        }
        return value
    }

    return (
        <LanguageContext.Provider value={{ lang, setLang, t }}>
            {children}
        </LanguageContext.Provider>
    )
}

export const useLanguage = () => {
    const context = useContext(LanguageContext)
    if (!context) throw new Error("useLanguage must be used within a LanguageProvider")
    return context
}
