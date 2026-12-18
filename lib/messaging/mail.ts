import nodemailer from "nodemailer"
import type { Transporter } from "nodemailer"

/**
 * R3 (B2-25): one attempt on the configured port and secure
 * mode, never a blind second attempt on another port. Before
 * this, every send tried 465 then 587 ignoring SMTP_PORT and
 * SMTP_SECURE, so a delivered-but-unacknowledged first attempt
 * could duplicate invoices and quotations. A failure here is
 * reported once, with `ambiguous` marking failures where the
 * server may already have accepted the message (timeout or
 * connection drop after DATA); the caller decides whether a
 * human should resend. Every message carries a plain-text
 * alternative derived from the HTML.
 */
export interface SmtpConfig {
    host?: string
    port: number
    secure: boolean
    user?: string
    pass?: string
    from: string
}

export function resolveSmtpConfig(
    env: Record<string, string | undefined> = process.env
): SmtpConfig {
    const parsedPort = Number(env.SMTP_PORT)
    const port =
        Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535
            ? parsedPort
            : 465
    const secure =
        env.SMTP_SECURE === "true"
            ? true
            : env.SMTP_SECURE === "false"
              ? false
              : port === 465
    return {
        host: env.SMTP_HOST,
        port,
        secure,
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
        // From must match the authenticated account for SPF/DKIM;
        // no hardcoded fallback address any more.
        from: env.SMTP_FROM || env.SMTP_USER || "",
    }
}

export function htmlToText(html: string): string {
    return html
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|tr|h[1-6]|li)>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/[ \t]+/g, " ")
        .replace(/\n\s*\n+/g, "\n\n")
        .trim()
}

function buildTransporter(config: SmtpConfig): Transporter {
    return nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: { user: config.user, pass: config.pass },
        // TLS certificate verification stays on (R-14).
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 10000,
    })
}

export interface SendMailOptions {
    replyTo?: string
    text?: string
}

export const sendMail = async (
    to: string,
    subject: string,
    html: string,
    options: SendMailOptions = {}
) => {
    const config = resolveSmtpConfig()
    if (!config.host || !config.user || !config.pass || !config.from) {
        return {
            success: false,
            ambiguous: false,
            error: new Error("SMTP configuration is incomplete."),
        }
    }
    try {
        const transporter = buildTransporter(config)
        const info = await transporter.sendMail({
            from: `"NexIT Solutions" <${config.from}>`,
            to,
            subject,
            html,
            text: options.text ?? htmlToText(html),
            ...(options.replyTo ? { replyTo: options.replyTo } : {}),
        })
        console.log(`Email sent via ${config.port}/${config.secure ? "SSL" : "STARTTLS"}:`, info.messageId)
        return { success: true, ambiguous: false, info }
    } catch (error) {
        const e = error as { code?: string; command?: string; responseCode?: number }
        // Ambiguous: the server may have accepted the message
        // before the failure (timeout, reset, or a failure at the
        // DATA stage). Never auto-retry these.
        const ambiguous =
            e?.code === "ETIMEDOUT" ||
            e?.code === "ESOCKET" ||
            e?.code === "ECONNECTION" ||
            e?.command === "DATA"
        console.error("SMTP send failed (single attempt, no retry):", {
            message: (error as Error)?.message,
            code: e?.code,
            responseCode: e?.responseCode,
            command: e?.command,
            ambiguous,
        })
        return { success: false, ambiguous, error }
    }
}
