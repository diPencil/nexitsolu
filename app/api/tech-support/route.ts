import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";
import {
    emailField,
    nullableString,
    parseBody,
    requiredString,
    z,
} from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * Phase 3: public tech-support form gets the same treatment as the
 * other public forms: rate limit, zod allowlist (unknown fields
 * such as status are stripped, never stored), and field errors.
 */
const techSupportSchema = z.object({
    name: requiredString(200, "Name"),
    email: emailField,
    phone: nullableString(60, "Phone"),
    whatsapp: nullableString(60, "WhatsApp"),
    supportType: requiredString(200, "Support type"),
    message: requiredString(10000, "Message"),
});

export async function POST(req: Request) {
    try {
        const limited = rateLimitGuard(
            req,
            "tech-support",
            RATE_LIMITS.publicForm.limit,
            RATE_LIMITS.publicForm.windowMs
        );
        if (limited) return limited;
        const parsed = await parseBody(req, techSupportSchema);
        if (!parsed.ok) return parsed.response;
        const { name, email, supportType, message } = parsed.data;
        const phone = parsed.data.phone ?? null;
        const whatsapp = parsed.data.whatsapp ?? null;

        const newRequest = await prisma.techSupportRequest.create({
            data: {
                name,
                email,
                phone,
                whatsapp,
                supportType,
                message,
            },
        });

        await notifyAdmins(
            "تذكرة دعم فني", "Tech Support Ticket",
            `طلب دعم فني جديد من ${name} بخصوص ${supportType}`, `New tech support request from ${name} regarding ${supportType}`,
            "SUPPORT"
        );

        await logBusinessActivity(
            { email, name, role: "GUEST" },
            {
                action: "TECH_SUPPORT_FORM",
                summary: `Tech support form: ${name} (${email}), ${supportType}`,
                resourceType: "TechSupportRequest",
                resourceId: newRequest.id,
                req,
            }
        );

        return NextResponse.json(newRequest, { status: 201 });
    } catch (error) {
        console.error("Error saving tech support request:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
