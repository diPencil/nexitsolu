import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { recordActivity } from "@/lib/activity/activity-log";
import { parseBody, z } from "@/lib/shared/validation";
import {
    RATE_LIMITS,
    clientIp,
    rateLimitExceeded,
    recordRateLimitHit,
    rateLimitResponse,
} from "@/lib/shared/rate-limit";

/**
 * Ingest logs from Edge middleware (cannot use Prisma there).
 * Protected by ACTIVITY_LOG_INTERNAL_SECRET, set in production.
 *
 * R2 (B2-18): the secret comparison is constant-time (done in R0),
 * failed guesses are throttled per address, and the payload is a
 * capped zod schema, so field types and metadata size are checked
 * before anything is written. A malformed payload is an honest
 * 400, not a silent { ok: true } with nothing stored.
 */
const optionalText = (max: number) =>
    z
        .union([z.string().max(max), z.null(), z.undefined()])
        .transform((value) => value ?? null);

const activitySchema = z.object({
    userId: optionalText(100),
    userEmail: optionalText(320),
    userRole: optionalText(64),
    username: optionalText(200),
    action: z.string().trim().min(1).max(120),
    category: z.string().trim().min(1).max(64),
    summary: z.string().trim().min(1).max(500),
    path: optionalText(500),
    method: optionalText(16),
    resourceType: optionalText(64),
    resourceId: optionalText(128),
    metadata: z
        .record(z.string().max(100), z.unknown())
        .refine(
            (value) => JSON.stringify(value).length <= 8000,
            "metadata is too large"
        )
        .nullable()
        .optional()
        .transform((value) => value ?? null),
    ip: optionalText(64),
    userAgent: optionalText(500),
});

export async function POST(req: Request) {
    const secret = process.env["ACTIVITY_LOG_INTERNAL_SECRET"];
    if (!secret) {
        return NextResponse.json(
            { error: "Logging not configured" },
            { status: 503 }
        );
    }
    const failureKey = `internal-activity-auth:${clientIp(req)}`;
    const throttled = rateLimitExceeded(
        failureKey,
        RATE_LIMITS.internalAuthFailure.limit
    );
    if (!throttled.allowed) {
        return rateLimitResponse(throttled.retryAfterSec);
    }
    const given = Buffer.from(req.headers.get("x-internal-log-secret") || "", "utf8");
    const wanted = Buffer.from(secret, "utf8");
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
        recordRateLimitHit(
            failureKey,
            RATE_LIMITS.internalAuthFailure.windowMs
        );
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = await parseBody(req, activitySchema);
    if (!parsed.ok) return parsed.response;
    const stored = await recordActivity(parsed.data);
    if (!stored) {
        return NextResponse.json(
            { error: "Activity could not be stored" },
            { status: 500 }
        );
    }
    return NextResponse.json({ ok: true });
}
