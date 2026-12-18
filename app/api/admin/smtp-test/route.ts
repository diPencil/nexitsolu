import { NextResponse } from "next/server"
import nodemailer from "nodemailer"
import { requireAdmin } from "@/lib/shared/require-admin";

/**
 * Phase 2 (B-22): testing SMTP is a side effect, so it is a POST,
 * never a GET. It tests only the configured host, port, and secure
 * mode, returns no host, username, or provider error detail, and is
 * throttled so repeated clicks cannot hammer the mail provider
 * into a lockout. No email is sent; verify() only authenticates.
 */

let lastTestAt = 0
const THROTTLE_MS = 30_000

export async function GET() {
    return NextResponse.json(
        { error: "Use POST to run the SMTP test. It changes nothing and sends no email." },
        { status: 405 }
    )
}

export async function POST() {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const now = Date.now()
        if (now - lastTestAt < THROTTLE_MS) {
            return NextResponse.json(
                { error: "SMTP test was just run. Wait 30 seconds before testing again." },
                { status: 429 }
            )
        }
        lastTestAt = now

        const host = process.env.SMTP_HOST
        const port = Number(process.env.SMTP_PORT) || 465
        const secure = process.env.SMTP_SECURE === "true" || port === 465
        const configured = Boolean(host && process.env.SMTP_USER && process.env.SMTP_PASS)
        if (!configured) {
            return NextResponse.json({
                ok: false,
                configured: false,
                message: "SMTP is not fully configured on the server.",
            })
        }

        try {
            const transporter = nodemailer.createTransport({
                host,
                port,
                secure,
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS,
                },
                connectionTimeout: 10000,
                greetingTimeout: 10000,
                socketTimeout: 10000,
            })
            await transporter.verify()
            return NextResponse.json({
                ok: true,
                configured: true,
                message: "SMTP connection and authentication succeeded with the configured settings.",
            })
        } catch (error) {
            console.error("SMTP test failed:", error)
            return NextResponse.json({
                ok: false,
                configured: true,
                message: "SMTP connection or authentication failed with the configured settings. Check the server mail configuration.",
            })
        }
    } catch (error) {
        console.error("SMTP test error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
