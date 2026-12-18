import { NextResponse } from "next/server";

/**
 * Phase 3 (R-12): in-memory rate limiting for login, public
 * forms, register, and AI chat.
 *
 * Honest limits of this implementation, documented for the joint
 * review: counters live in this Node process only. They reset on
 * restart and are not shared between instances, so a multi-
 * instance deployment needs a shared store (the Phase 4 or
 * infrastructure decision). For the current single-instance
 * deployment this stops credential stuffing bursts, form spam,
 * and AI cost abuse from one source.
 *
 * Client identity: the first x-forwarded-for value, else
 * x-real-ip, else "unknown". Behind the production proxy the
 * forwarded header is set by the proxy. Keys also include the
 * account or email where one exists, so rotating addresses does
 * not reset the per-account budget, and one abusive address does
 * not lock out every account behind a shared NAT for long.
 */

type WindowEntry = { count: number; resetAt: number };

const windows = new Map<string, WindowEntry>();
const MAX_KEYS = 10000;

function prune(now: number): void {
    if (windows.size < MAX_KEYS) return;
    for (const [key, entry] of windows) {
        if (entry.resetAt <= now) windows.delete(key);
    }
    // Still full of live windows: drop the oldest inserted keys
    // rather than growing without bound under attack.
    while (windows.size >= MAX_KEYS) {
        const oldest = windows.keys().next().value;
        if (oldest === undefined) break;
        windows.delete(oldest);
    }
}

export type RateLimitResult = {
    allowed: boolean;
    remaining: number;
    retryAfterSec: number;
};

/**
 * Count one attempt against `key`. Returns allowed=false once
 * more than `limit` attempts land inside `windowMs`.
 */
export function checkRateLimit(
    key: string,
    limit: number,
    windowMs: number
): RateLimitResult {
    const now = Date.now();
    prune(now);
    const entry = windows.get(key);
    if (!entry || entry.resetAt <= now) {
        windows.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
    }
    entry.count += 1;
    if (entry.count > limit) {
        return {
            allowed: false,
            remaining: 0,
            retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
        };
    }
    return {
        allowed: true,
        remaining: limit - entry.count,
        retryAfterSec: 0,
    };
}

/** Peek without counting, for login where only failures count. */
export function rateLimitExceeded(
    key: string,
    limit: number
): RateLimitResult {
    const now = Date.now();
    const entry = windows.get(key);
    if (!entry || entry.resetAt <= now || entry.count < limit) {
        return {
            allowed: true,
            remaining: entry ? Math.max(0, limit - entry.count) : limit,
            retryAfterSec: 0,
        };
    }
    return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
}

/** Record one failure against a window (login attempts). */
export function recordRateLimitHit(key: string, windowMs: number): void {
    const now = Date.now();
    prune(now);
    const entry = windows.get(key);
    if (!entry || entry.resetAt <= now) {
        windows.set(key, { count: 1, resetAt: now + windowMs });
        return;
    }
    entry.count += 1;
}

/** Clear a window after a success (a good login resets failures). */
export function clearRateLimit(key: string): void {
    windows.delete(key);
}

export function clientIp(req: Request): string {
    const forwarded = req.headers.get("x-forwarded-for");
    if (forwarded) {
        const first = forwarded.split(",")[0]?.trim();
        if (first) return first.slice(0, 64);
    }
    const real = req.headers.get("x-real-ip")?.trim();
    if (real) return real.slice(0, 64);
    return "unknown";
}

/**
 * Documented limits. Login counts failures only: 10 failed
 * attempts per identifier and address in 15 minutes. Public
 * forms count attempts per address: 10 in 10 minutes, register
 * 10 in an hour. AI chat: 30 messages per minute per address.
 */
export const RATE_LIMITS = {
    loginFailures: { limit: 10, windowMs: 15 * 60 * 1000 },
    publicForm: { limit: 10, windowMs: 10 * 60 * 1000 },
    register: { limit: 10, windowMs: 60 * 60 * 1000 },
    // R0 (B2-07): 10 AI messages per minute per address, down from
    // 30, and the route also caps total input characters and a
    // daily global budget.
    aiChat: { limit: 10, windowMs: 60 * 1000 },
    // R0 (B2-05): checkout attempts per account and address.
    checkout: { limit: 10, windowMs: 10 * 60 * 1000 },
    // R2 (B2-12): authenticated mutations, counted per account and
    // address. Generous for real use, stops spam loops.
    message: { limit: 30, windowMs: 60 * 1000 },
    review: { limit: 10, windowMs: 10 * 60 * 1000 },
    toggle: { limit: 60, windowMs: 60 * 1000 },
    profileUpdate: { limit: 30, windowMs: 10 * 60 * 1000 },
    notificationRead: { limit: 60, windowMs: 60 * 1000 },
    orderCancel: { limit: 10, windowMs: 10 * 60 * 1000 },
    pusherAuth: { limit: 120, windowMs: 60 * 1000 },
    adminSend: { limit: 30, windowMs: 10 * 60 * 1000 },
    // R2 (B2-10): change-password attempts per account and address.
    changePassword: { limit: 10, windowMs: 15 * 60 * 1000 },
    // R2 (B2-16): product view/share counters per address and product.
    productStats: { limit: 60, windowMs: 60 * 1000 },
    // R2 (B2-18): failed internal-ingest secret guesses per address.
    internalAuthFailure: { limit: 30, windowMs: 10 * 60 * 1000 },
} as const;

export function rateLimitResponse(retryAfterSec: number): NextResponse {
    const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
    return NextResponse.json(
        {
            error: `Too many attempts. Please wait about ${minutes} minute${minutes === 1 ? "" : "s"} and try again.`,
            errorAr: `محاولات كثيرة جداً. يرجى الانتظار حوالي ${minutes} دقيقة ثم المحاولة مرة أخرى.`,
            retryAfter: retryAfterSec,
        },
        {
            status: 429,
            headers: { "Retry-After": String(retryAfterSec) },
        }
    );
}

/**
 * One-call guard for public endpoints: returns a 429 response
 * when the budget is spent, or null when the request may pass.
 */
export function rateLimitGuard(
    req: Request,
    bucket: string,
    limit: number,
    windowMs: number,
    identity?: string | null
): NextResponse | null {
    const key = identity
        ? `${bucket}:${clientIp(req)}:${identity.trim().toLowerCase().slice(0, 200)}`
        : `${bucket}:${clientIp(req)}`;
    const result = checkRateLimit(key, limit, windowMs);
    if (!result.allowed) return rateLimitResponse(result.retryAfterSec);
    return null;
}
