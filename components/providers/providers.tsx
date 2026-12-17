"use client"

import { SessionProvider } from "next-auth/react"
import { Toaster } from "@/components/ui/feedback/sonner"
import { ChatBubble } from "@/components/chat/chat-bubble"
import { CartProvider } from "@/lib/cart/cart-context"
import { ThemeProvider } from "next-themes"

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange={false}>
            <SessionProvider>
                <CartProvider>
                    {children}
                    <ChatBubble />
                    <Toaster position="top-center" />
                </CartProvider>
            </SessionProvider>
        </ThemeProvider>
    )
}
