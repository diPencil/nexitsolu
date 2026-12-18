import { NextResponse } from "next/server";
import { jsonError } from "@/lib/shared/admin-api";
import { requireAdmin } from "@/lib/shared/require-admin";
import { parseBody, requiredString, z } from "@/lib/shared/validation";
import {
    approveLearning,
    deleteApproved,
    dismissLearning,
    getNexbotAdminData,
    type NexbotMutationResult,
} from "@/lib/ai/nexbot-engine";

/**
 * NexBot learning admin API.
 * GET returns answer source stats, pending learning questions, and
 * approved knowledge entries. POST performs one admin action:
 * approve, dismiss, or delete-approved.
 */

const keywordsField = z
    .union([
        z.array(z.string().trim().min(1).max(80)).max(20),
        z.string().max(1000),
        z.undefined(),
    ])
    .transform((value) => {
        if (value === undefined) return [];
        if (Array.isArray(value)) return value;
        return value
            .split(/[,،]/)
            .map((keyword) => keyword.trim())
            .filter(Boolean)
            .slice(0, 20);
    });

const optionalAnswer = z
    .union([z.string().max(4000), z.undefined()])
    .transform((value) => (value ?? "").trim());

const actionSchema = z.discriminatedUnion("action", [
    z.object({
        action: z.literal("approve"),
        id: requiredString(128, "Id"),
        answerEn: optionalAnswer,
        answerAr: optionalAnswer,
        keywords: keywordsField,
    }),
    z.object({
        action: z.literal("dismiss"),
        id: requiredString(128, "Id"),
    }),
    z.object({
        action: z.literal("delete-approved"),
        id: requiredString(128, "Id"),
    }),
]);

function mutationResponse(result: NexbotMutationResult): NextResponse {
    if (result.ok) {
        return NextResponse.json({ ok: true });
    }
    if (result.reason === "not-found") {
        return jsonError("NexBot entry not found", 404);
    }
    if (result.reason === "already-approved") {
        return jsonError("This question is already approved", 409);
    }
    return jsonError("Internal Server Error", 500);
}

export async function GET() {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const data = await getNexbotAdminData();
        return NextResponse.json(data);
    } catch (error) {
        console.error("GET admin nexbot error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const parsed = await parseBody(req, actionSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;

        if (body.action === "approve") {
            if (!body.answerEn && !body.answerAr) {
                return NextResponse.json(
                    {
                        error: "answerEn: Write an answer in English, Arabic, or both",
                        fields: {
                            answerEn: [
                                "Write an answer in English, Arabic, or both",
                            ],
                        },
                    },
                    { status: 400 }
                );
            }
            return mutationResponse(
                await approveLearning(body.id, {
                    answerEn: body.answerEn,
                    answerAr: body.answerAr,
                    keywords: body.keywords,
                })
            );
        }
        if (body.action === "dismiss") {
            return mutationResponse(await dismissLearning(body.id));
        }
        return mutationResponse(await deleteApproved(body.id));
    } catch (error) {
        console.error("POST admin nexbot error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
