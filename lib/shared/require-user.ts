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
};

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
    return { ok: true, session, user: { ...user, id } };
}
