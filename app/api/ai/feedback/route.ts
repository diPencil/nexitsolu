import { NextResponse } from "next/server";
import { recordActivity } from "@/lib/activity/activity-log";
import { nullableString, parseBody, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * R2 (A2-26): NexBot thumbs feedback was decorative local state.
 * It is now recorded in the existing activity log (no schema
 * change) so the team can review which answers helped. Only the
 * rating, language, and a capped excerpt of the answer are
 * stored; no visitor identity is collected.
 */
const feedbackSchema = z.object({
    rating: z.enum(["up", "down"]),
    lang: z.enum(["en", "ar"]).optional(),
    excerpt: nullableString(500, "Excerpt"),
});

export async function POST(req: Request) {
    const limited = rateLimitGuard(
        req,
        "nexbot-feedback",
        RATE_LIMITS.publicForm.limit,
        RATE_LIMITS.publicForm.windowMs
    );
    if (limited) return limited;

    const parsed = await parseBody(req, feedbackSchema);
    if (!parsed.ok) return parsed.response;

    const stored = await recordActivity({
        action: "NEXBOT_FEEDBACK",
        category: "nexbot",
        summary: `NexBot answer rated ${parsed.data.rating}`,
        metadata: {
            rating: parsed.data.rating,
            lang: parsed.data.lang ?? null,
            excerpt: parsed.data.excerpt ?? null,
        },
    });
    if (!stored) {
        return NextResponse.json(
            { error: "Feedback could not be stored" },
            { status: 500 }
        );
    }
    return NextResponse.json({ ok: true });
}
