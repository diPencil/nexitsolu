import { prisma } from "@/lib/db/prisma"
import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth/auth"
import { sendMail } from "@/lib/messaging/mail"
import { notifyAdmins } from "@/lib/messaging/notifications"
import { escapeHtml } from "@/lib/shared/document-totals"
import { logBusinessActivity } from "@/lib/activity/log-business-activity"
import { emailField, nullableString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { findService } from "@/lib/shared/service-catalog";

/**
 * Public quotation request intake (Phase 2, C-02). The lead is saved
 * first and is then visible in the admin quotation-requests surface;
 * admins get an in-app notification like every other lead type.
 * Email is best effort after the save: a mail failure must never
 * return 500 for a lead that was stored, because that invites a
 * duplicate resubmission.
 */
export async function POST(req: Request) {
    try {
        const limited = rateLimitGuard(
            req,
            "quotation-request",
            RATE_LIMITS.publicForm.limit,
            RATE_LIMITS.publicForm.windowMs
        )
        if (limited) return limited
        const parsed = await parseBody(
            req,
            z.object({
                name: requiredString(200, "Name"),
                email: emailField,
                phone: nullableString(60, "Phone"),
                company: nullableString(200, "Company"),
                service: nullableString(200, "Service"),
                serviceSlug: nullableString(120, "Service"),
                plan: nullableString(120, "Plan"),
                budget: nullableString(120, "Budget"),
                timeline: nullableString(120, "Timeline"),
                website: nullableString(200, "Website"),
                message: requiredString(10000, "Message"),
            })
        )
        if (!parsed.ok) return parsed.response
        // R2 (B2-17): also cap submissions per recipient address,
        // so rotating source addresses cannot flood one inbox.
        const recipientLimited = rateLimitGuard(
            req,
            "quotation-request-recipient",
            RATE_LIMITS.publicForm.limit,
            RATE_LIMITS.publicForm.windowMs,
            parsed.data.email
        )
        if (recipientLimited) return recipientLimited
        const name = parsed.data.name
        const email = parsed.data.email
        const phone = parsed.data.phone ?? null
        const company = parsed.data.company ?? null
        // Honeypot: the public form renders this field hidden, so a
        // filled value means an automated submission.
        if (parsed.data.website) {
            return NextResponse.json(
                { error: "Invalid submission" },
                { status: 400 }
            )
        }
        const plan = parsed.data.plan ?? null
        const budget = parsed.data.budget ?? null
        const timeline = parsed.data.timeline ?? null
        const resolvedService = parsed.data.serviceSlug
            ? findService(parsed.data.serviceSlug)
            : null
        if (parsed.data.serviceSlug && !resolvedService) {
            return NextResponse.json(
                {
                    error: "serviceSlug: Unknown service",
                    fields: { serviceSlug: ["Unknown service"] },
                },
                { status: 400 }
            )
        }
        // The service column is VARCHAR(191): keep the composed,
        // human-readable label inside that limit. The prefix makes
        // service orders searchable and distinct in the admin leads.
        const service = resolvedService
            ? `Service order: ${resolvedService.enLabel} (${resolvedService.slug})${plan ? `, Plan: ${plan}` : ""}`.slice(0, 191)
            : parsed.data.service ?? null
        const customerMessage = parsed.data.message
        const structured =
            resolvedService || plan || budget || timeline
                ? [
                      `[service-order:${resolvedService?.slug ?? "general"}]`,
                      ...(resolvedService
                          ? [`Service: ${resolvedService.enLabel} (${resolvedService.slug})`]
                          : []),
                      ...(plan ? [`Plan: ${plan}`] : []),
                      ...(budget ? [`Budget: ${budget}`] : []),
                      ...(timeline ? [`Timeline: ${timeline}`] : []),
                      "",
                      customerMessage,
                  ].join("\n")
                : customerMessage
        const message = structured.slice(0, 10000)

        const session = await getServerSession(authOptions)
        const userId = (session?.user as any)?.id ?? null

        // Idempotency: an identical resubmission inside two minutes
        // (double click, retry after a slow response) returns the
        // lead that was already stored instead of a duplicate.
        const duplicate = await prisma.quotationRequest.findFirst({
            where: {
                email,
                service,
                message,
                createdAt: { gte: new Date(Date.now() - 2 * 60 * 1000) },
            },
            orderBy: { createdAt: "desc" },
            select: { id: true },
        })
        if (duplicate) {
            return NextResponse.json(
                { success: true, id: duplicate.id, deduplicated: true },
                { status: 200 }
            )
        }

        const request = await prisma.quotationRequest.create({
            data: { userId, name, email, phone, company, service, message, status: "PENDING" },
        })

        await notifyAdmins(
            "طلب عرض سعر جديد",
            "New Quotation Request",
            `طلب عرض سعر جديد من ${name}${company ? ` (${company})` : ""}${service ? `: ${service}` : ""}`,
            `New quotation request from ${name}${company ? ` (${company})` : ""}${service ? `: ${service}` : ""}`,
            "QUOTATION_REQUEST"
        )
        await logBusinessActivity(
            { email, name, role: userId ? "CUSTOMER" : "GUEST" },
            {
                action: "QUOTATION_REQUEST_CREATE",
                summary: `Quotation request: ${name} (${email})${service ? `, ${service}` : ""}`,
                resourceType: "QuotationRequest",
                resourceId: request.id,
                req,
            }
        )

        const adminHtml = `
            <div style="font-family: sans-serif; padding: 20px; color: #333;">
                <h2 style="color: #0066FF;">New Quotation Request</h2>
                <p><strong>From:</strong> ${escapeHtml(name)}</p>
                <p><strong>Email:</strong> ${escapeHtml(email)}</p>
                ${phone ? `<p><strong>Phone:</strong> ${escapeHtml(phone)}</p>` : ""}
                ${company ? `<p><strong>Company:</strong> ${escapeHtml(company)}</p>` : ""}
                ${service ? `<p><strong>Service:</strong> ${escapeHtml(service)}</p>` : ""}
                <div style="margin-top: 20px; padding: 15px; background: #f9f9f9; border-left: 4px solid #0066FF;">
                    <p style="margin: 0; font-weight: bold;">Message:</p>
                    <p style="margin: 5px 0 0; white-space: pre-wrap;">${escapeHtml(message)}</p>
                </div>
                <p style="margin-top: 20px; font-size: 0.8em; color: #666;">This request was submitted from the NexIT Website and is waiting in the admin quotation requests.</p>
            </div>
        `
        // R2 (B2-17): the confirmation to the submitted address
        // carries no submitter-controlled text at all, so the form
        // cannot be used as a branded spam or phishing relay to an
        // arbitrary inbox. The full submission goes only to the
        // admin mailbox above. Subject inputs have CR and LF
        // stripped before they reach the mailer.
        const userHtml = `
            <div style="font-family: sans-serif; padding: 20px; color: #333;">
                <div style="text-align: center; border-bottom: 2px solid #0066FF; padding-bottom: 20px;">
                    <h1 style="color: #0066FF; margin: 0;">NexIT Solutions</h1>
                </div>
                <p>Hello,</p>
                <p>Thank you for reaching out to us. We have received your quotation request.</p>
                <p>One of our team members will review your details and get back to you shortly with more information or a formal quotation.</p>
                <p>If you did not submit this request, you can ignore this message.</p>
                <p>Best regards,<br/><strong>NexIT Solutions Team</strong></p>
            </div>
        `
        const subjectName = (company || name).replace(/[\r\n]+/g, " ").slice(0, 120)
        // Reserved .invalid addresses can never receive mail; skip
        // SMTP entirely for them instead of hammering the provider.
        const mailTargets = email.endsWith(".invalid") ? [] : [

            [process.env.SMTP_USER || "sales@nexitsolu.com", `New Quotation Request: ${subjectName}`, adminHtml],
            [email, "We've received your quotation request - NexIT Solutions", userHtml],
        ] as const
        for (const [to, subject, html] of mailTargets) {
            try {
                const result = await sendMail(to, subject, html)
                if (!result.success) {
                    console.error("Quotation request email failed (lead saved):", result.error)
                }
            } catch (mailError) {
                console.error("Quotation request email failed (lead saved):", mailError)
            }
        }

        return NextResponse.json({ success: true, id: request.id }, { status: 201 })
    } catch (error) {
        console.error("Quotation request error:", error)
        return NextResponse.json({ error: "Failed to submit request" }, { status: 500 })
    }
}
