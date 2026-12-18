import { prisma } from "@/lib/db/prisma"
import { NextResponse } from "next/server"
import { sendMail } from "@/lib/messaging/mail"
import { escapeHtml } from "@/lib/shared/document-totals"
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity"
import { requireAdmin } from "@/lib/shared/require-admin";
import { parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

function num(v: unknown): number {
    if (typeof v === "number" && Number.isFinite(v)) return v
    const n = parseFloat(String(v ?? ""))
    return Number.isFinite(n) ? n : 0
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const limited = rateLimitGuard(
            req,
            "admin-document-send",
            RATE_LIMITS.adminSend.limit,
            RATE_LIMITS.adminSend.windowMs,
            (session.user as any)?.id ?? null
        );
        if (limited) return limited;

        const parsed = await parseBody(
            req,
            z.object({ id: requiredString(100, "Document id") })
        )
        if (!parsed.ok) return parsed.response
        const { id } = parsed.data
        const inv = await prisma.invoice.findUnique({
            where: { id },
            include: {
                user: { select: { id: true, name: true, email: true, phone: true, governorate: true } },
                order: { select: { paidAmount: true } },
            }
        })

        if (!inv || !inv.user) {
            return NextResponse.json({ error: "Invoice or user not found" }, { status: 404 })
        }
        if (inv.status === "CANCELLED") {
            return NextResponse.json(
                { error: "This invoice is CANCELLED and cannot be sent. Create a new invoice instead." },
                { status: 409 }
            )
        }

        const items = Array.isArray(inv.items) ? (inv.items as Record<string, unknown>[]) : []
        // R3 (C2-04): the email shows the same paid and
        // remaining split as the PDF. Invoices have no paidAmount
        // column yet (Phase 4), so the paid amount comes from a
        // linked order, or the full total when PAID.
        const invoiceTotal = num(inv.amount)
        const amountPaid =
            inv.status === "PAID"
                ? invoiceTotal
                : Math.min(Math.max(num(inv.order?.paidAmount), 0), invoiceTotal)
        const amountDue = inv.status === "CANCELLED" ? 0 : Math.max(invoiceTotal - amountPaid, 0)

        // Prepare email content
        const subject = `New Invoice: ${inv.invoiceNo} from NexIT Solutions`
        const html = `
            <div style="font-family: sans-serif; padding: 20px; color: #333; max-width: 600px; margin: auto; border: 1px solid #ddd; border-radius: 8px;">
                <div style="text-align: center; border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 20px;">
                    <img src="https://nexitsolu.com/nexit-logo.png" alt="NexIT Solutions Logo" style="width: 180px; height: auto; margin-bottom: 10px;" />
                    <p style="color: #666; margin: 5px 0 0;">Innovative Systems & Digital Transformation</p>
                </div>
                
                <h2>Invoice details: ${escapeHtml(inv.invoiceNo)}</h2>
                <p>Hello ${escapeHtml(inv.user.name)},</p>
                <p>You have received a new invoice from NexIT Solutions. Please find the details below:</p>
                
                <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
                    <thead>
                        <tr style="background: #f4f4f4;">
                            <th style="padding: 12px; border: 1px solid #ddd; text-align: left;">Description</th>
                            <th style="padding: 12px; border: 1px solid #ddd; text-align: center;">Qty</th>
                            <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">Price</th>
                            <th style="padding: 12px; border: 1px solid #ddd; text-align: right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map((item) => {
                            const qty = num(item.quantity)
                            const price = num(item.price)
                            const desc = escapeHtml(item.description ?? "")
                            return `
                            <tr>
                                <td style="padding: 12px; border: 1px solid #ddd;">${desc}</td>
                                <td style="padding: 12px; border: 1px solid #ddd; text-align: center;">${qty}</td>
                                <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${price.toFixed(2)}</td>
                                <td style="padding: 12px; border: 1px solid #ddd; text-align: right;">${(qty * price).toFixed(2)}</td>
                            </tr>`
                        }).join("")}
                    </tbody>
                    <tfoot>
                        ${num(inv.subtotal) !== 0 ? `
                        <tr>
                            <td colspan="3" style="padding: 12px; text-align: right; font-weight: bold;">Subtotal:</td>
                            <td style="padding: 12px; text-align: right;">${num(inv.subtotal).toFixed(2)} EGP</td>
                        </tr>` : ''}
                        ${num(inv.discount) !== 0 ? `
                        <tr>
                            <td colspan="3" style="padding: 12px; text-align: right; color: #10b981; font-weight: bold;">Discount:</td>
                            <td style="padding: 12px; text-align: right; color: #10b981;">- ${num(inv.discount).toFixed(2)} EGP</td>
                        </tr>` : ''}
                        ${num(inv.tax) !== 0 ? `
                        <tr>
                            <td colspan="3" style="padding: 12px; text-align: right; color: #eab308; font-weight: bold;">Tax:</td>
                            <td style="padding: 12px; text-align: right; color: #eab308;">+ ${(num(inv.subtotal) * num(inv.tax) / 100).toFixed(2)} EGP (${num(inv.tax)}%)</td>
                        </tr>` : ''}
                        <tr style="background: #3b82f6; color: white;">
                            <td colspan="3" style="padding: 12px; text-align: right; font-weight: bold; font-size: 1.2em;">Total:</td>
                            <td style="padding: 12px; text-align: right; font-weight: bold; font-size: 1.2em;">${num(inv.amount).toFixed(2)} EGP</td>
                        </tr>
                        ${amountPaid > 0 ? `
                        <tr>
                            <td colspan="3" style="padding: 12px; text-align: right; font-weight: bold;">Amount paid:</td>
                            <td style="padding: 12px; text-align: right;">${amountPaid.toFixed(2)} EGP</td>
                        </tr>` : ''}
                        <tr>
                            <td colspan="3" style="padding: 12px; text-align: right; font-weight: bold;">Amount due:</td>
                            <td style="padding: 12px; text-align: right; font-weight: bold;">${amountDue.toFixed(2)} EGP</td>
                        </tr>
                    </tfoot>
                </table>
                
                ${inv.notes ? `
                <div style="background: #f9f9f9; padding: 15px; border-radius: 4px; border-left: 4px solid #3b82f6; margin-bottom: 20px;">
                    <p style="margin: 0; font-weight: bold; font-size: 0.9em; color: #3b82f6;">NOTES:</p>
                    <p style="margin: 5px 0 0; color: #555; white-space: pre-wrap;">${escapeHtml(inv.notes)}</p>
                </div>` : ''}
                
                ${inv.dueDate ? `<p style="color: #ef4444; font-weight: bold;">* Due date: ${new Date(inv.dueDate).toLocaleDateString()}</p>` : ''}
                
                <p>You can view and pay your invoice from your dashboard.</p>
                <p style="margin-top: 30px;">Best regards,<br/><strong>NexIT Solutions Team</strong></p>
            </div>
        `

        const result = await sendMail(inv.user.email, subject, html)
        if (result.success) {
            await logBusinessActivity(sessionUser(session), {
                action: "INVOICE_EMAIL_SENT",
                summary: `Emailed invoice ${escapeHtml(inv.invoiceNo)} to ${inv.user.email}`,
                resourceType: "Invoice",
                resourceId: inv.id,
                req,
            })
            return NextResponse.json({ message: "Invoice sent successfully" })
        } else {
            console.error("Mail send failed:", result.error)
            // SMTP internals stay in the server log (B-11).
            return NextResponse.json(
                { error: "Failed to send email. Check the mail configuration and try again." },
                { status: 500 }
            )
        }

    } catch (error: any) {
        console.error("API error:", error)
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
    }
}
