import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { requireUser } from "@/lib/shared/require-user";
import { parseBody, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { encode, getToken } from "next-auth/jwt";
import {
    notePasswordChanged,
    passwordChangedMarkerData,
} from "@/lib/auth/password-changed";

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

        // Item 3: the password update and its password-changed
        // marker commit together, so a change can never succeed
        // without the revocation marker other sessions check.
        const changedAtMs = Date.now();
        await prisma.$transaction([
            prisma.user.update({
                where: { id: userId },
                data: { password: hashedNewPassword },
            }),
            prisma.activityLog.create({
                data: passwordChangedMarkerData(
                    {
                        userId,
                        userEmail: user.email,
                        userRole: user.role,
                        username: user.username,
                        summary: `Password changed by ${user.email}; other sessions revoked`,
                    },
                    changedAtMs
                ),
            }),
        ]);
        notePasswordChanged(userId, changedAtMs);

        const response = NextResponse.json(
            {
                message: "Password updated successfully",
                sessionsRevoked: true,
            },
            { status: 200 }
        );

        // Keep this session signed in: reissue its cookie with
        // authAt set to the marker time. Every other token was
        // issued before the marker and is revoked by the jwt
        // callback on its next request. If the cookie cannot be
        // reissued, this session is revoked like the others and
        // the user simply signs in again with the new password.
        try {
            const secret = process.env.NEXTAUTH_SECRET;
            const token = secret
                ? await getToken({ req: req as never, secret })
                : null;
            if (secret && token) {
                const cookieHeader = req.headers.get("cookie") ?? "";
                const names = cookieHeader
                    .split(";")
                    .map((part) => part.split("=")[0]?.trim())
                    .filter(Boolean) as string[];
                const baseName =
                    names.find(
                        (name) =>
                            name === "__Secure-next-auth.session-token" ||
                            name === "next-auth.session-token"
                    ) ??
                    names
                        .find((name) =>
                            /^(?:__Secure-)?next-auth\.session-token\.\d+$/.test(name)
                        )
                        ?.replace(/\.\d+$/, "") ??
                    "next-auth.session-token";
                const { exp: _exp, iat: _iat, ...claims } = token as Record<
                    string,
                    unknown
                >;
                const encoded = await encode({
                    token: {
                        ...claims,
                        authAt: changedAtMs,
                        refreshedAt: Date.now(),
                    } as never,
                    secret,
                    maxAge: 30 * 24 * 60 * 60,
                });
                const secure = baseName.startsWith("__Secure-");
                response.cookies.set(baseName, encoded, {
                    httpOnly: true,
                    sameSite: "lax",
                    path: "/",
                    secure,
                    maxAge: 30 * 24 * 60 * 60,
                });
                // Drop any chunked cookies from the old token so the
                // fresh single cookie is the one NextAuth reads.
                for (const name of names) {
                    if (
                        name.startsWith(`${baseName}.`) &&
                        /^\d+$/.test(name.slice(baseName.length + 1))
                    ) {
                        response.cookies.set(name, "", {
                            httpOnly: true,
                            sameSite: "lax",
                            path: "/",
                            secure,
                            maxAge: 0,
                        });
                    }
                }
            }
        } catch (e) {
            console.error("Change password session reissue failed:", e);
        }
        return response;
    } catch (error) {
        console.error("Change password error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
