import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import { emailField, nullableString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { PENDING_VERIFICATION_STATUS } from "@/lib/auth/password-reset";

const registerSchema = z.object({
    name: requiredString(200, "Name"),
    username: requiredString(100, "Username"),
    email: emailField,
    phone: nullableString(60, "Phone"),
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
        const parsed = await parseBody(req, registerSchema);
        if (!parsed.ok) return parsed.response;
        const { name, username, email, password } = parsed.data;
        const phone = parsed.data.phone ?? null;
        const governorate = parsed.data.governorate ?? null;

        const emailExists = await prisma.user.findUnique({
            where: { email },
        });

        if (emailExists) {
            // R0 (B2-03): an unclaimed guest Managed IT account must
            // not be a dead end for its email owner. Point them at
            // the claim path instead of a plain conflict.
            if (emailExists.status === PENDING_VERIFICATION_STATUS) {
                return NextResponse.json(
                    {
                        error: "This email has a pending request waiting for verification. Use Forgot password on the login page to claim the account.",
                        errorAr: "هذا البريد له طلب بانتظار التحقق. استخدم نسيت كلمة المرور في صفحة تسجيل الدخول لتفعيل الحساب.",
                        code: "ACCOUNT_PENDING_CLAIM",
                    },
                    { status: 409 }
                );
            }
            return NextResponse.json({ error: "Email already exists" }, { status: 409 });
        }

        const usernameExists = await prisma.user.findUnique({
            where: { username },
        });

        if (usernameExists) {
            return NextResponse.json({ error: "Username already taken" }, { status: 409 });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                name,
                username,
                email,
                phone,
                governorate,
                password: hashedPassword,
                role: "CUSTOMER", // Default role
            },
            select: SAFE_USER_SELECT,
        });

        await notifyAdmins(
            "عميل جديد", "New Customer",
            `تم تسجيل عميل جديد: ${name} (${email})`, `New customer registered: ${name} (${email})`,
            "CUSTOMER"
        );

        await logBusinessActivity(
            {
                id: user.id,
                email: user.email,
                name: user.name,
                role: "CUSTOMER",
                username: user.username,
            },
            {
                action: "REGISTER_CUSTOMER",
                summary: `New customer account: ${username} (${email})`,
                resourceType: "User",
                resourceId: user.id,
                req,
            }
        );

        return NextResponse.json(user);
    } catch (error: any) {
        if (error?.code === "P2002") {
            return NextResponse.json(
                { error: "Email or username already exists" },
                { status: 409 }
            );
        }
        console.error("Registration error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
