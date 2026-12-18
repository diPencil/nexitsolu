import { createHash, createHmac, timingSafeEqual } from "crypto";

/**
 * R0 (A2-04, B2-03): password recovery and account claim without a
 * schema change. The schema has no verification-token table and no
 * emailVerified field, and migrations are owner-gated, so reset
 * tokens are stateless signed tokens instead of stored rows:
 *
 * - The signature key is derived from NEXTAUTH_SECRET plus a hash
 *   of the account's current password hash. A successful reset
 *   changes the password hash, which changes the key, so every
 *   outstanding token for that account stops verifying. That makes
 *   each token single-use in practice without storing it.
 * - Tokens carry an expiry (60 minutes for a forgot-password mail,
 *   longer for the Managed IT claim mail) and the user id only.
 *   The user id in an unverified token is used solely to load the
 *   account whose password hash must then verify the signature.
 * - Guest Managed IT accounts are created with status
 *   PENDING_VERIFICATION (the existing free-text User.status field)
 *   and a random unknown password. They cannot sign in. The email
 *   owner claims the account through this same reset flow, which
 *   sets a real password and flips the status back to ACTIVE, so a
 *   squatted email is recoverable by its owner and by nobody else.
 *
 * Honest limit: without a token table there is no per-token
 * revocation list. Revoking all outstanding tokens for an account
 * is done by changing its password, which is exactly what a reset
 * or an admin password change does.
 */

export const PENDING_VERIFICATION_STATUS = "PENDING_VERIFICATION";

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
export const ACCOUNT_CLAIM_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type ResetUser = { id: string; password: string };

function signingKey(user: ResetUser): Buffer | null {
    const secret = process.env.NEXTAUTH_SECRET;
    if (!secret) return null;
    const passwordFingerprint = createHash("sha256")
        .update(user.password)
        .digest("hex");
    return createHmac("sha256", secret)
        .update(`nexit-password-reset:${user.id}:${passwordFingerprint}`)
        .digest();
}

function base64UrlEncode(text: string): string {
    return Buffer.from(text, "utf8").toString("base64url");
}

export function createPasswordResetToken(
    user: ResetUser,
    ttlMs: number = PASSWORD_RESET_TTL_MS
): string | null {
    const key = signingKey(user);
    if (!key) return null;
    const payload = base64UrlEncode(
        JSON.stringify({ uid: user.id, exp: Date.now() + ttlMs })
    );
    const signature = createHmac("sha256", key)
        .update(payload)
        .digest("base64url");
    return `v1.${payload}.${signature}`;
}

/**
 * Read the user id and expiry out of a token WITHOUT trusting them.
 * Callers must load that user and pass the token through
 * verifyPasswordResetToken before acting on it.
 */
export function decodePasswordResetToken(
    token: unknown
): { uid: string; exp: number } | null {
    if (typeof token !== "string" || token.length > 500) return null;
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0] !== "v1") return null;
    try {
        const parsed = JSON.parse(
            Buffer.from(parts[1], "base64url").toString("utf8")
        ) as { uid?: unknown; exp?: unknown };
        if (typeof parsed.uid !== "string" || !parsed.uid) return null;
        if (typeof parsed.exp !== "number" || !Number.isFinite(parsed.exp)) {
            return null;
        }
        return { uid: parsed.uid, exp: parsed.exp };
    } catch {
        return null;
    }
}

export function verifyPasswordResetToken(
    token: unknown,
    user: ResetUser
): boolean {
    const decoded = decodePasswordResetToken(token);
    if (!decoded || decoded.uid !== user.id) return false;
    if (decoded.exp <= Date.now()) return false;
    const key = signingKey(user);
    if (!key) return false;
    const parts = (token as string).split(".");
    const expected = createHmac("sha256", key)
        .update(parts[1])
        .digest("base64url");
    const given = Buffer.from(parts[2], "utf8");
    const wanted = Buffer.from(expected, "utf8");
    if (given.length !== wanted.length) return false;
    return timingSafeEqual(given, wanted);
}

/**
 * Absolute base URL for links sent by email. Deliberately never
 * derived from request headers: a spoofed Host must not be able to
 * put an attacker domain into a victim's reset email. Set
 * NEXTAUTH_URL in production; the localhost default is for the
 * local development server only.
 */
export function publicBaseUrl(): string {
    const configured = process.env.NEXTAUTH_URL?.trim();
    if (configured) {
        try {
            const url = new URL(configured);
            if (url.protocol === "https:" || url.protocol === "http:") {
                return url.origin;
            }
        } catch {
            // Fall through to the development default below.
        }
    }
    return "http://localhost:3000";
}

export function passwordResetLink(token: string): string {
    return `${publicBaseUrl()}/reset-password?token=${encodeURIComponent(token)}`;
}
