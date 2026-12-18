import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import {
    PENDING_VERIFICATION_STATUS,
    decodePasswordResetToken,
    verifyPasswordResetToken,
} from "@/lib/auth/password-reset";
import { parseBody, z } from "@/lib/shared/validation";
import { rateLimitGuard } from "@/lib/shared/rate-limit";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";

/**
 * R0 (A2-04, B2-03): set a new password from an emailed reset
 * link. The stateless token is bound to the current password
 * hash, so it stops verifying the moment this succeeds, and also
 * if the password changes any other way. For a guest Managed IT
 * account still PENDING_VERIFICATION this is the claim step: the
 * mailbox owner sets a real password and the account activates.
 */

const resetSchema = z.object({
    token: z.string().min(10).max(500),
    password: z
        .string({ message: "Password is required" })
        .min(8, "Password must be at least 8 characters")
        .max(200, "Password must be 200 characters or less"),
});

const INVALID_TOKEN = {
    error: "This reset link is invalid or has expired. Request a new one.",
    errorAr: "رابط إعادة التعيين هذا غير صالح أو منتهي. اطلب رابطاً جديداً.",
};

export async function POST(req: Request) {
    try {
        const limited = rateLimitGuard(
            req,
            "reset-password",
            10,
            60 * 60 * 1000
        );
        if (limited) return limited;
        const parsed = await parseBody(req, resetSchema);
        if (!parsed.ok) return parsed.response;
        const { token, password } = parsed.data;

        const decoded = decodePasswordResetToken(token);
        if (!decoded) {
            return NextResponse.json(INVALID_TOKEN, { status: 400 });
        }
        const user = await prisma.user.findUnique({
            where: { id: decoded.uid },
            select: {
                id: true,
                email: true,
                name: true,
                password: true,
                status: true,
            },
        });
        if (!user || user.status === "BLOCKED") {
            return NextResponse.json(INVALID_TOKEN, { status: 400 });
        }
        if (!verifyPasswordResetToken(token, user)) {
            return NextResponse.json(INVALID_TOKEN, { status: 400 });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const wasPending = user.status === PENDING_VERIFICATION_STATUS;
        await prisma.user.update({
            where: { id: user.id },
            data: {
                password: hashedPassword,
                ...(wasPending ? { status: "ACTIVE" } : {}),
            },
        });

        await logBusinessActivity(
            { id: user.id, email: user.email, name: user.name },
            {
                action: wasPending ? "ACCOUNT_CLAIMED" : "PASSWORD_RESET",
                summary: wasPending
                    ? `Pending account claimed by email owner: ${user.email}`
                    : `Password reset completed for ${user.email}`,
                resourceType: "User",
                resourceId: user.id,
                req,
            }
        );

        return NextResponse.json({ ok: true, claimed: wasPending });
    } catch (error) {
        console.error("Reset password error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
