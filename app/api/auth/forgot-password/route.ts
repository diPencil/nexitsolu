import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import {
    createPasswordResetToken,
    passwordResetLink,
} from "@/lib/auth/password-reset";
import { sendMail } from "@/lib/messaging/mail";
import { emailField, parseBody, z } from "@/lib/shared/validation";
import { rateLimitGuard } from "@/lib/shared/rate-limit";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";

/**
 * R0 (A2-04): request a password reset link by email. The response
 * is deliberately identical whether or not the email has an
 * account, so this endpoint cannot be used to enumerate customers.
 * It also serves as the claim path for guest Managed IT accounts
 * that are still PENDING_VERIFICATION (B2-03): only the mailbox
 * owner receives the link, and using it activates the account.
 */

const forgotSchema = z.object({
    email: emailField,
    lang: z.enum(["en", "ar"]).optional().default("en"),
});

const GENERIC_MESSAGE =
    "If an account exists for this email, a password reset link has been sent to it. The link expires in 60 minutes.";
const GENERIC_MESSAGE_AR =
    "إذا كان هناك حساب مرتبط بهذا البريد، فقد تم إرسال رابط إعادة تعيين كلمة المرور إليه. ينتهي الرابط خلال 60 دقيقة.";

export async function POST(req: Request) {
    try {
        const parsed = await parseBody(req, forgotSchema);
        if (!parsed.ok) return parsed.response;
        const { email, lang } = parsed.data;

        // Per address and per email budget: reset mail must not
        // become a spam cannon aimed at a victim inbox.
        const limited = rateLimitGuard(
            req,
            "forgot-password",
            5,
            60 * 60 * 1000,
            email
        );
        if (limited) return limited;

        const user = await prisma.user.findUnique({
            where: { email },
            select: { id: true, email: true, name: true, password: true, status: true },
        });

        // Reserved .invalid addresses can never receive mail; skip
        // SMTP for them, same as the quotation request flow.
        if (user && user.status !== "BLOCKED" && !email.endsWith(".invalid")) {
            const token = createPasswordResetToken(user);
            if (token) {
                const link = passwordResetLink(token);
                const isAr = lang === "ar";
                const subject = isAr
                    ? "إعادة تعيين كلمة المرور - NexIT Solutions"
                    : "Reset your password - NexIT Solutions";
                const html = isAr
                    ? `<div dir="rtl" style="font-family: sans-serif; padding: 20px; color: #333;"><h2 style="color: #0066FF;">NexIT Solutions</h2><p>تلقينا طلباً لإعادة تعيين كلمة مرور حسابك.</p><p><a href="${link}" style="color: #0066FF; font-weight: bold;">اضغط هنا لتعيين كلمة مرور جديدة</a></p><p>ينتهي هذا الرابط خلال 60 دقيقة ويعمل مرة واحدة فقط. إذا لم تطلب ذلك، تجاهل هذه الرسالة ولن يتغير شيء.</p></div>`
                    : `<div style="font-family: sans-serif; padding: 20px; color: #333;"><h2 style="color: #0066FF;">NexIT Solutions</h2><p>We received a request to reset the password for your account.</p><p><a href="${link}" style="color: #0066FF; font-weight: bold;">Set a new password</a></p><p>This link expires in 60 minutes and works once only. If you did not request it, ignore this email and nothing will change.</p></div>`;
                const result = await sendMail(email, subject, html);
                if (!result.success) {
                    // Never leak mail delivery state to the caller:
                    // it would confirm the account exists.
                    console.error("Password reset email failed to send.");
                }
                await logBusinessActivity(
                    { id: user.id, email: user.email, name: user.name },
                    {
                        action: "PASSWORD_RESET_REQUESTED",
                        summary: `Password reset link requested for ${user.email}`,
                        resourceType: "User",
                        resourceId: user.id,
                        req,
                    }
                );
            }
        }

        return NextResponse.json({
            ok: true,
            message: GENERIC_MESSAGE,
            messageAr: GENERIC_MESSAGE_AR,
        });
    } catch (error) {
        console.error("Forgot password error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
