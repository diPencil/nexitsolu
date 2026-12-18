import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import { emailField, nullableString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

const corporateRegisterSchema = z.object({
    name: requiredString(200, "Name"),
    username: requiredString(100, "Company name"),
    position: requiredString(200, "Position"),
    email: emailField,
    phone: nullableString(60, "Phone"),
    whatsapp: nullableString(60, "WhatsApp"),
    governorate: nullableString(200, "Governorate"),
    password: z
        .string({ message: "Password is required" })
        .min(8, "Password must be at least 8 characters")
        .max(200, "Password must be 200 characters or less"),
});

export async function POST(req: Request) {
    try {
        const limited = rateLimitGuard(
            req,
            "register",
            RATE_LIMITS.register.limit,
            RATE_LIMITS.register.windowMs
        );
        if (limited) return limited;
        const parsed = await parseBody(req, corporateRegisterSchema);
        if (!parsed.ok) return parsed.response;
        const { name, username, position, email, password } = parsed.data;
        const phone = parsed.data.phone ?? null;
        const whatsapp = parsed.data.whatsapp ?? null;
        const governorate = parsed.data.governorate ?? null;

        const emailExists = await prisma.user.findUnique({
            where: { email },
        });

        if (emailExists) {
            return NextResponse.json({ error: "Email already exists" }, { status: 409 });
        }

        const usernameExists = await prisma.user.findUnique({
            where: { username },
        });

        if (usernameExists) {
            return NextResponse.json(
                { error: "Company name (username) already taken" },
                { status: 409 }
            );
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                name,
                username,     // This serves as the company name per user request
                position,     // Owner, Manager, etc.
                email,
                phone,        // Company's phone
                whatsapp,     // Company's Whatsapp
                governorate,
                password: hashedPassword,
                role: "COMPANY", // Assign distinct role for corporate registrations
            },
            select: SAFE_USER_SELECT,
        });

        await notifyAdmins(
            "شركة جديدة", "New Company",
            `تم تسجيل شركة جديدة: ${name} (${username})`, `New company registered: ${name} (${username})`,
            "CUSTOMER"
        );

        await logBusinessActivity(
            {
                id: user.id,
                email: user.email,
                name: user.name,
                role: "COMPANY",
                username: user.username,
            },
            {
                action: "REGISTER_COMPANY",
                summary: `New company account: ${name} (@${username})`,
                resourceType: "User",
                resourceId: user.id,
                req,
            }
        );

        return NextResponse.json(user);
    } catch (error: any) {
        if (error?.code === "P2002") {
            return NextResponse.json(
                { error: "Email or company name already exists" },
                { status: 409 }
            );
        }
        console.error("Corporate Registration error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
