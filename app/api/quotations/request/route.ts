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
                message: requiredString(10000, "Message"),
            })
        )
        if (!parsed.ok) return parsed.response
        const name = parsed.data.name
        const email = parsed.data.email
        const phone = parsed.data.phone ?? null
        const company = parsed.data.company ?? null
        const service = parsed.data.service ?? null
        const message = parsed.data.message

        const session = await getServerSession(authOptions)
        const userId = (session?.user as any)?.id ?? null

        const request = await prisma.quotationRequest.create({
            data: { userId, name, email, phone, company, service, message, status: "PENDING" },
        })

        await notifyAdmins(
            "طلب عرض سعر جديد",
            "New Quotation Request",
            `طلب عرض سعر جديد من ${name}${company ? ` (${company})` : ""}`,
            `New quotation request from ${name}${company ? ` (${company})` : ""}`,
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
        const userHtml = `
            <div style="font-family: sans-serif; padding: 20px; color: #333;">
                <div style="text-align: center; border-bottom: 2px solid #0066FF; padding-bottom: 20px;">
                    <h1 style="color: #0066FF; margin: 0;">NexIT Solutions</h1>
                </div>
                <p>Hello ${escapeHtml(name)},</p>
                <p>Thank you for reaching out to us. We have received your request for a quotation regarding <strong>${escapeHtml(service || "our services")}</strong>.</p>
                <p>One of our team members will review your details and get back to you shortly with more information or a formal quotation.</p>
                <div style="background: #f0f7ff; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 0; font-weight: bold;">Request Details:</p>
                    <p style="margin: 5px 0 0; font-size: 0.9em; color: #555;">${escapeHtml(message.substring(0, 100))}${message.length > 100 ? "..." : ""}</p>
                </div>
                <p>Best regards,<br/><strong>NexIT Solutions Team</strong></p>
            </div>
        `
        // Reserved .invalid addresses can never receive mail; skip
        // SMTP entirely for them instead of hammering the provider.
        const mailTargets = email.endsWith(".invalid") ? [] : [

            [process.env.SMTP_USER || "sales@nexitsolu.com", `New Quotation Request: ${company || name}`, adminHtml],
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
