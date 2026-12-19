import { getServerSession } from "next-auth";
import type { Session } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth/auth";

/**
 * R0 (B2-09): one shared gate for authenticated non-admin routes.
 * Owner-scoped list routes used to check only that a session exists
 * and then filter by session.user.id. Prisma silently drops
 * undefined values from a where clause, so a session without an id
 * claim would have turned an owner filter into "return every
 * customer row". This helper fails closed: no session, or a session
 * whose id claim is missing or not a non-empty string, is a 401.
 */

export type SessionUser = {
    id: string;
    email?: string | null;
    name?: string | null;
    role?: string;
    username?: string | null;
    status?: string;
    accountRole?: string;
};

/** Roles a real account session may carry (prisma Role enum). */
const SESSION_ROLES = new Set(["CUSTOMER", "COMPANY", "ADMIN"]);

export type RequireUserResult =
    | { ok: true; session: Session; user: SessionUser }
    | { ok: false; response: NextResponse };

/** The id claim of a session, or null when it is absent or malformed. */
export function sessionUserId(session: Session | null): string | null {
    const id = (session?.user as { id?: unknown } | undefined)?.id;
    return typeof id === "string" && id.trim() ? id : null;
}

export async function requireUser(): Promise<RequireUserResult> {
    const session = await getServerSession(authOptions);
    // Status gate first: auth.ts strips id and role from a blocked,
    // pending, or password-revoked session, so checking the id first
    // would hide the reason behind a plain 401. Pending companies
    // (item 4) get a clear activation message and code.
    const earlyUser = session?.user as SessionUser | undefined;
    if (
        earlyUser?.status === "BLOCKED" ||
        earlyUser?.status === "PENDING_VERIFICATION" ||
        earlyUser?.status === "SESSION_REVOKED"
    ) {
        const pendingCompany =
            earlyUser.status === "PENDING_VERIFICATION" &&
            (earlyUser.accountRole ?? earlyUser.role) === "COMPANY";
        return {
            ok: false,
            response: NextResponse.json(
                {
                    error: pendingCompany
                        ? "Your company account is pending activation by the NexIT team. You will be able to sign in once it is activated."
                        : earlyUser.status === "SESSION_REVOKED"
                          ? "This session was signed out because the password changed. Sign in again."
                          : "Forbidden",
                    errorAr: pendingCompany
                        ? "حساب شركتك بانتظار التفعيل من فريق NexIT. ستتمكن من تسجيل الدخول بعد تفعيله."
                        : earlyUser.status === "SESSION_REVOKED"
                          ? "تم تسجيل خروج هذه الجلسة لأن كلمة المرور تغيرت. سجل الدخول مرة أخرى."
                          : "غير مسموح بالوصول.",
                    code: pendingCompany
                        ? "COMPANY_PENDING_ACTIVATION"
                        : earlyUser.status === "SESSION_REVOKED"
                          ? "SESSION_REVOKED"
                          : earlyUser.status === "PENDING_VERIFICATION"
                            ? "ACCOUNT_PENDING_VERIFICATION"
                            : "ACCOUNT_BLOCKED",
                },
                { status: 403 }
            ),
        };
    }
    const id = sessionUserId(session);
    if (!session?.user || !id) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            ),
        };
    }
    const user = session.user as SessionUser;
    // Fail closed on a session the JWT refresh has already
    // invalidated: when an account is blocked, still pending
    // verification, or deleted, auth.ts clears token.role and
    // stamps token.status. Such a session must not keep reading
    // owner-scoped data until token expiry.
    if (user.status === "BLOCKED" || user.status === "PENDING_VERIFICATION") {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Forbidden" },
                { status: 403 }
            ),
        };
    }
    if (!user.role || !SESSION_ROLES.has(user.role)) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            ),
        };
    }
    return { ok: true, session, user: { ...user, id } };
}
