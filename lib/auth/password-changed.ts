import { prisma } from "@/lib/db/prisma";

/**
 * Password-change session revocation without a schema change, plus
 * the corporate self-registration marker check.
 *
 * Mechanism (item 3): every password change, password reset, and
 * admin password reset writes one ActivityLog row with category
 * "password-changed" and the exact change time in milliseconds in
 * metadata.changedAtMs. Each JWT carries authAt, the millisecond
 * time it was issued at sign-in. The jwt callback in auth.ts
 * compares the latest marker for the user against authAt on every
 * session check: a token issued before the latest change is
 * revoked (role and id are stripped from the session), a token
 * issued after it is untouched. The session that performs a
 * change-password is reissued a fresh cookie by that route with
 * authAt set to the marker time, so it stays signed in while every
 * other session is revoked.
 *
 * Cache: the latest marker per user is cached in process for 30
 * seconds, and a change performed by this process updates the
 * cache immediately, so revocation is effective on the next
 * request here. Across multiple server processes the worst case
 * delay is the 30 second cache lifetime. A database error while
 * reading the marker keeps the prior token claims (same policy as
 * the existing 5 minute role/status refresh) and retries on the
 * next request because the cache entry is not refreshed.
 *
 * Corporate marker (item 4): a self-registered company is created
 * PENDING_VERIFICATION, the same status guest Managed IT accounts
 * use while waiting to be claimed by email. The two are told apart
 * by the REGISTER_COMPANY activity row corporate registration
 * writes: a pending company with that row waits for admin
 * activation and a password reset must not activate it, while a
 * pending guest account without it is still claimed (activated)
 * by the reset flow exactly as before.
 */

export const PASSWORD_CHANGED_CATEGORY = "password-changed";
export const SESSION_REVOKED_STATUS = "SESSION_REVOKED";

const CACHE_TTL_MS = 30 * 1000;

type CacheEntry = { changedAtMs: number | null; fetchedAt: number };

const globalCache = globalThis as typeof globalThis & {
    __nexitPasswordChangedCache?: Map<string, CacheEntry>;
};
const cache: Map<string, CacheEntry> =
    globalCache.__nexitPasswordChangedCache ??
    (globalCache.__nexitPasswordChangedCache = new Map());

export type PasswordChangedActor = {
    userId: string;
    userEmail?: string | null;
    userRole?: string | null;
    username?: string | null;
    summary: string;
};

/** ActivityLog create data for a marker, for use inside a transaction. */
export function passwordChangedMarkerData(
    actor: PasswordChangedActor,
    changedAtMs: number
) {
    return {
        userId: actor.userId,
        userEmail: actor.userEmail ?? undefined,
        userRole: actor.userRole ?? undefined,
        username: actor.username ?? undefined,
        action: "PASSWORD_CHANGED",
        category: PASSWORD_CHANGED_CATEGORY,
        summary: actor.summary.slice(0, 500),
        resourceType: "User",
        resourceId: actor.userId,
        metadata: { changedAtMs },
    };
}

/** Record a marker in the in-process cache after it is persisted. */
export function notePasswordChanged(userId: string, changedAtMs: number) {
    cache.set(userId, { changedAtMs, fetchedAt: Date.now() });
}

/** Persist a marker row and update the cache. Returns the change time. */
export async function recordPasswordChanged(
    actor: PasswordChangedActor
): Promise<number> {
    const changedAtMs = Date.now();
    await prisma.activityLog.create({
        data: passwordChangedMarkerData(actor, changedAtMs),
    });
    notePasswordChanged(actor.userId, changedAtMs);
    return changedAtMs;
}

/**
 * Latest password-change time for a user in milliseconds, or null
 * when the password has never changed through a tracked flow.
 * Cached for 30 seconds per user; throws on database error so the
 * caller can keep prior claims and retry.
 */
export async function getPasswordChangedAt(
    userId: string
): Promise<number | null> {
    const hit = cache.get(userId);
    if (hit && Date.now() - hit.fetchedAt < CACHE_TTL_MS) {
        return hit.changedAtMs;
    }
    const row = await prisma.activityLog.findFirst({
        where: { userId, category: PASSWORD_CHANGED_CATEGORY },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, metadata: true },
    });
    let changedAtMs: number | null = null;
    if (row) {
        const meta = row.metadata as { changedAtMs?: unknown } | null;
        changedAtMs =
            typeof meta?.changedAtMs === "number" && Number.isFinite(meta.changedAtMs)
                ? meta.changedAtMs
                : row.createdAt.getTime();
    }
    cache.set(userId, { changedAtMs, fetchedAt: Date.now() });
    return changedAtMs;
}

/**
 * True when this account came from corporate self-registration
 * (REGISTER_COMPANY activity row), as opposed to a guest Managed
 * IT account or an admin-created company.
 */
export async function hasCorporateRegistration(
    userId: string
): Promise<boolean> {
    const row = await prisma.activityLog.findFirst({
        where: { userId, action: "REGISTER_COMPANY" },
        select: { id: true },
    });
    return Boolean(row);
}
