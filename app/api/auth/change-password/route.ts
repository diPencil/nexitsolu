import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { requireUser } from "@/lib/shared/require-user";
import { parseBody, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * R2 (B2-10): the same password policy as registration (8 to 200
 * characters), zod validation so a non-string body is a 400 instead
 * of a bcrypt 500, and a per-account attempt limit so a stolen
 * session cannot guess the current password unthrottled. The new
 * password must differ from the current one.
 */
const changePasswordSchema = z.object({
    currentPassword: z
        .string({ message: "Current password is required" })
        .min(1, "Current password is required")
        .max(200, "Current password must be 200 characters or less"),
    newPassword: z
        .string({ message: "New password is required" })
        .min(8, "Password must be at least 8 characters")
        .max(200, "Password must be 200 characters or less"),
});

export async function POST(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;

        const limited = rateLimitGuard(
            req,
            "change-password",
            RATE_LIMITS.changePassword.limit,
            RATE_LIMITS.changePassword.windowMs,
            auth.user.id
        );
        if (limited) return limited;

        const parsed = await parseBody(req, changePasswordSchema);
        if (!parsed.ok) return parsed.response;
        const { currentPassword, newPassword } = parsed.data;

        if (newPassword === currentPassword) {
            return NextResponse.json(
                {
                    error: "New password must be different from the current password",
                    errorAr: "يجب أن تختلف كلمة المرور الجديدة عن الحالية",
                },
                { status: 400 }
            );
        }

        const userId = auth.user.id;
        const user = await prisma.user.findUnique({ where: { id: userId } });

        if (!user) {
            return NextResponse.json({ error: "User not found" }, { status: 404 });
        }

        const isPasswordCorrect = await bcrypt.compare(currentPassword, user.password);

        if (!isPasswordCorrect) {
            return NextResponse.json(
                {
                    error: "Incorrect current password",
                    errorAr: "كلمة المرور الحالية غير صحيحة",
                },
                { status: 400 }
            );
        }

        const hashedNewPassword = await bcrypt.hash(newPassword, 10);

        await prisma.user.update({
            where: { id: userId },
            data: { password: hashedNewPassword },
        });

        return NextResponse.json(
            { message: "Password updated successfully" },
            { status: 200 }
        );
    } catch (error) {
        console.error("Change password error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
