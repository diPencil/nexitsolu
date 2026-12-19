import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import { emailField, nullableString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { PENDING_VERIFICATION_STATUS } from "@/lib/auth/password-reset";
import { hasCorporateRegistration } from "@/lib/auth/password-changed";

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
            // R0 (B2-03): an unclaimed guest Managed IT account must
            // not be a dead end for its email owner. Point them at
            // the claim path instead of a plain conflict.
            if (emailExists.status === PENDING_VERIFICATION_STATUS) {
                // Item 4: an already self-registered company is
                // waiting for admin activation, not for an email
                // claim, so say that instead of pointing at Forgot
                // password.
                if (await hasCorporateRegistration(emailExists.id)) {
                    return NextResponse.json(
                        {
                            error: "This company account is already registered and pending activation by the NexIT team. You will be able to sign in once it is activated.",
                            errorAr: "حساب هذه الشركة مسجل بالفعل وبانتظار التفعيل من فريق NexIT. ستتمكن من تسجيل الدخول بعد تفعيله.",
                            code: "COMPANY_PENDING_ACTIVATION",
                        },
                        { status: 409 }
                    );
                }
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
                // Item 4: self-registered companies start pending
                // admin activation. They cannot sign in or use the
                // portal until an admin activates them in
                // /admin/companies. Admin-created companies and
                // existing ACTIVE companies are unaffected.
                status: PENDING_VERIFICATION_STATUS,
            },
            select: SAFE_USER_SELECT,
        });

        await notifyAdmins(
            "شركة جديدة", "New Company",
            `تم تسجيل شركة جديدة: ${name} (${username})`, `New company pending activation: ${name} (${username})`,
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
                summary: `New company account pending activation: ${name} (@${username})`,
                resourceType: "User",
                resourceId: user.id,
                req,
            }
        );

        return NextResponse.json({
            ...user,
            pendingActivation: true,
            message:
                "Your company account was created and is pending activation by the NexIT team. You will be able to sign in once it is activated.",
            messageAr:
                "تم إنشاء حساب شركتك وهو الآن بانتظار التفعيل من فريق NexIT. ستتمكن من تسجيل الدخول بعد تفعيله.",
        });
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
