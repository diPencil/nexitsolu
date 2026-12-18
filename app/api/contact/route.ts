import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";
import { emailField, nullableString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

const contactSchema = z.object({
    name: requiredString(200, "Name"),
    email: emailField,
    phone: nullableString(60, "Phone"),
    subject: nullableString(300, "Subject"),
    message: requiredString(10000, "Message"),
});

export async function POST(req: Request) {
    try {
        const limited = rateLimitGuard(
            req,
            "contact",
            RATE_LIMITS.publicForm.limit,
            RATE_LIMITS.publicForm.windowMs
        );
        if (limited) return limited;
        const parsed = await parseBody(req, contactSchema);
        if (!parsed.ok) return parsed.response;
        const { name, email, message } = parsed.data;
        const phone = parsed.data.phone ?? null;
        const subject = parsed.data.subject ?? null;

        const newContact = await prisma.contactMessage.create({
            data: {
                name,
                email,
                phone,
                subject,
                message,
            },
        });

        await notifyAdmins(
            "تواصل معنا", "Contact Us",
            `رسالة جديدة من ${name}`, `New message from ${name}`,
            "CONTACT"
        );

        await logBusinessActivity(
            { email, name, role: "GUEST" },
            {
                action: "CONTACT_FORM",
                summary: `Contact form: ${name} (${email})${subject ? `, ${subject}` : ""}`,
                resourceType: "ContactMessage",
                resourceId: newContact.id,
                req,
            }
        );

        return NextResponse.json(newContact, { status: 201 });
    } catch (error) {
        console.error("Error saving contact message:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
