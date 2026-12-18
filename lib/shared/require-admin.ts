import { getServerSession } from "next-auth";
import type { Session } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { jsonError } from "@/lib/shared/admin-api";
import type { NextResponse } from "next/server";

/**
 * Phase 3: one shared admin gate for every admin API route.
 * Replaces the copy-pasted inline session checks so the rule lives
 * in exactly one place: no session is 401, a signed-in non-admin
 * is 403. The middleware gate on /api/admin/* (Phase 2, B-16) is
 * defense in depth in front of this; its one deliberate exception,
 * public GET shipping zones for storefront checkout, does not use
 * this helper and stays public.
 */

export type AdminSessionUser = {
    id: string;
    email?: string | null;
    name?: string | null;
    role?: string;
    username?: string | null;
};

export type RequireAdminResult =
    | { ok: true; session: Session; user: AdminSessionUser }
    | { ok: false; response: NextResponse };

export async function requireAdmin(): Promise<RequireAdminResult> {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return { ok: false, response: jsonError("Unauthorized", 401) };
    }
    const user = session.user as AdminSessionUser;
    if (!user.id) {
        return { ok: false, response: jsonError("Unauthorized", 401) };
    }
    if (user.role !== "ADMIN") {
        return { ok: false, response: jsonError("Forbidden", 403) };
    }
    return { ok: true, session, user };
}
