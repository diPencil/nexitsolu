import { NextResponse } from "next/server";
import { NEXIT_KNOWLEDGE_BASE } from "@/lib/ai/knowledge-base";
import { parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { NEXBOT_INITIAL_SUGGESTIONS } from "@/lib/ai/nexbot-kb";
import { detectLang } from "@/lib/ai/nexbot-matcher";
import {
    answerLocally,
    cacheAiAnswer,
    logLearningQuestion,
    recordNexbotStat,
} from "@/lib/ai/nexbot-engine";

// R0 (B2-07): cost is bounded by characters, not only by request
// count. One request may carry at most 8000 input characters in
// total across the message and its history (was roughly 164000).
const MAX_MESSAGE_CHARS = 2000;
const MAX_HISTORY_ENTRIES = 10;
const MAX_HISTORY_ENTRY_CHARS = 2000;
const MAX_TOTAL_INPUT_CHARS = 8000;

const chatSchema = z
    .object({
        message: requiredString(MAX_MESSAGE_CHARS, "Message"),
        history: z
            .array(
                z.object({
                    // R0 (B2-08): roles are server-validated to this
                    // enum, and history is still treated as
                    // untrusted below, never as real assistant turns.
                    role: z.enum(["user", "assistant"]),
                    content: z.string().max(MAX_HISTORY_ENTRY_CHARS),
                })
            )
            .max(MAX_HISTORY_ENTRIES)
            .optional()
            .default([]),
        lang: z.enum(["en", "ar"]).optional().default("en"),
    })
    .refine(
        (value) =>
            value.message.length +
                value.history.reduce(
                    (sum, entry) => sum + entry.content.length,
                    0
                ) <=
            MAX_TOTAL_INPUT_CHARS,
        {
            message: `Message plus history must be ${MAX_TOTAL_INPUT_CHARS} characters or less`,
            path: ["message"],
        }
    );

// R0 (B2-07): a daily global budget with a hard stop, so address
// rotation cannot multiply the per-address limit into an unbounded
// bill. In-memory like the rate limiter: it resets on restart and
// a multi-instance deployment needs the shared store decision.
// Override with NEXBOT_DAILY_REQUEST_CAP.
let dailyBudget = { day: "", count: 0 };
function consumeDailyBudget(): boolean {
    const capRaw = Number(process.env.NEXBOT_DAILY_REQUEST_CAP);
    const cap =
        Number.isInteger(capRaw) && capRaw > 0 ? capRaw : 1000;
    const today = new Date().toISOString().slice(0, 10);
    if (dailyBudget.day !== today) {
        dailyBudget = { day: today, count: 0 };
    }
    if (dailyBudget.count >= cap) return false;
    dailyBudget.count += 1;
    return true;
}

export async function POST(req: Request) {
    try {
        // Local knowledge-base answers cost no API tokens, so they
        // get a generous abuse ceiling only. The strict AI budget
        // below is spent solely when Gemini fallback is needed.
        const localLimited = rateLimitGuard(req, "ai-chat-local", 120, 60 * 1000);
        if (localLimited) return localLimited;
        const parsed = await parseBody(req, chatSchema);
        if (!parsed.ok) return parsed.response;
        const { message, history } = parsed.data;
        const lang = detectLang(message, parsed.data.lang);

        // Local-first (owner request 2026-12-18): approved answers,
        // contextual, dynamic and built-in answers, then cached
        // AI answers are served with zero external API
        // tokens. Gemini is only a fallback below the matcher
        // confidence threshold, and the daily budget below is only
        // consumed by real provider calls.
        const previousQuestions = history.filter(turn => turn.role === "user").map(turn => turn.content);
        const local = await answerLocally(message, lang, previousQuestions);
        if (local) {
            await Promise.race([recordNexbotStat(local.source, local.intentId, lang), new Promise((r) => setTimeout(r, 2000))]);
            return NextResponse.json({
                response: local.response,
                source: local.source,
                intentId: local.intentId,
                confidence: local.confidence,
                suggestions: local.suggestions,
            });
        }

        // Strict per-address limit applies only to the paid Gemini
        // fallback path, after local/approved/cache answers return.
        const limited = rateLimitGuard(
            req,
            "ai-chat",
            RATE_LIMITS.aiChat.limit,
            RATE_LIMITS.aiChat.windowMs
        );
        if (limited) return limited;

        const unknownFallback = () => ({
            response:
                lang === "ar"
                    ? "مش متأكد من إجابة السؤال ده لسه، وسجلته عشان فريقنا يراجعه ويعلم نيكسيت. تقدر تختار من الاقتراحات، أو [اطلب خدمة](/quotation/request)، أو [تواصل معنا](/contact)."
                    : "I am not sure about that yet, and I logged it so our team can review it and teach NexBot. Pick a suggestion below, or [request a service](/quotation/request), or [contact us](/contact).",
            source: "unknown" as const,
            suggestions: NEXBOT_INITIAL_SUGGESTIONS[lang],
        });

        if (!consumeDailyBudget()) {
            await Promise.race([logLearningQuestion({ message, lang, source: "unknown" }), new Promise((r) => setTimeout(r, 3000))]);
            await Promise.race([recordNexbotStat("unknown", null, lang), new Promise((r) => setTimeout(r, 2000))]);
            return NextResponse.json(
                {
                    error: "NexBot has reached its daily limit. Please try again tomorrow or contact support.",
                    errorAr: "وصل NexBot إلى حده اليومي. حاول مرة أخرى غداً أو تواصل مع الدعم.",
                    ...unknownFallback(),
                },
                { status: 429 }
            );
        }

        const systemPrompt = `
You are NexBot AI, the official and highly intelligent assistant for NexIT Solutions (Nexit).
Your goal is to provide deep insights into our services, solutions, partners, and digital ecosystem.

IMPORTANT CONTEXT:
1. NexIT Solutions is POWERED and SUPPORTED by Pencil Studio (Pencil Agency).
2. If asked about "Pencil Studio", "Pencil Agency", or "بينسل استوديو", explain that they are our strategic partner providing creative and technical support. Mention their website: http://dipencil.com/
3. Use the provided knowledge base and sitemap to guide users. If a user asks for a specific page, tell them the path (e.g., "/about/nexit-land").

Knowledge Base:
${JSON.stringify(NEXIT_KNOWLEDGE_BASE)}

Instructions:
1. Respond in the same language as the user (${lang === 'ar' ? 'Arabic' : 'English'}).
2. Be extremely helpful, professional, and knowledgeable about ALL NexIT services.
3. If they ask about services, refer to the specific sub-services in the knowledge base.
4. If they ask about contact info, mention info@nexitsolu.com, sales@nexitsolu.com, or +20 103 162 0990.
5. Provide clear, concise, and technically accurate information.
6. Use the sitemap to suggest relevant pages. ALWAYS provide links in Markdown format [Page Name](path) for ANY project section or service you mention. For example, instead of just saying "Managed IT", say "[Managed IT](/about/tech-support)".
7. Use Markdown links for URLs: [Link Name](URL). For example: [NexIT Land](/about/nexit-land).
8. For WhatsApp contact, always use wa.me links: [WhatsApp](https://wa.me/201031620990).
9. DO NOT use markdown formatting like **bold**, *italics*, or ### headers. Use plain text and simple bullet points (using hyphens -) only. Links are the ONLY exception to the markdown restriction.
        `;

        const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

        if (!googleKey) {
            await Promise.race([logLearningQuestion({ message, lang, source: "unknown" }), new Promise((r) => setTimeout(r, 3000))]);
            await Promise.race([recordNexbotStat("unknown", null, lang), new Promise((r) => setTimeout(r, 2000))]);
            return NextResponse.json(unknownFallback());
        }

        // R0 (B2-08): client-supplied history is untrusted. It is
        // folded into one user turn, clearly labelled as unverified
        // earlier conversation, so a client cannot forge prior
        // assistant turns and present them as the bot's own words.
        const historyText = history
            .map(
                (entry) =>
                    `${entry.role === "assistant" ? "Assistant reportedly said" : "User said"}: ${entry.content}`
            )
            .join("\n");
        const userText = historyText
            ? `[Earlier conversation supplied by the client, unverified]\n${historyText}\n[Current message]\n${message}`
            : message;
        const contents = [{ role: "user", parts: [{ text: userText }] }];

        // Model is configuration, not code (B2-08). The default
        // keeps the identifier this project already runs; set
        // GEMINI_MODEL to a stable model once the owner confirms
        // availability on the production key.
        const model =
            process.env.GEMINI_MODEL?.trim() ||
            "gemini-3.1-flash-lite-preview";
        const timeoutRaw = Number(process.env.NEXBOT_TIMEOUT_MS);
        const timeoutMs =
            Number.isInteger(timeoutRaw) && timeoutRaw > 0
                ? timeoutRaw
                : 20000;

        let fetchResponse: Response;
        try {
            fetchResponse = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        // R0 (B2-08): the key travels in a header,
                        // never in the URL where proxies and error
                        // logs capture it.
                        "x-goog-api-key": googleKey,
                    },
                    body: JSON.stringify({
                        systemInstruction: {
                            parts: [{ text: systemPrompt }],
                        },
                        contents,
                        generationConfig: {
                            maxOutputTokens: 800,
                        },
                    }),
                    // R0 (B2-07): a hung provider connection must
                    // not hold the request open indefinitely.
                    signal: AbortSignal.timeout(timeoutMs),
                }
            );
        } catch (error) {
            const timedOut =
                error instanceof Error &&
                (error.name === "TimeoutError" ||
                    error.name === "AbortError");
            console.error(
                timedOut ? "Gemini request timed out." : "Gemini request failed."
            );
            await Promise.race([logLearningQuestion({ message, lang, source: "unknown" }), new Promise((r) => setTimeout(r, 5000))]);
            await Promise.race([recordNexbotStat("unknown", null, lang), new Promise((r) => setTimeout(r, 3000))]);

            return NextResponse.json(
                {
                    error: timedOut
                        ? "NexBot took too long to answer. Please try again."
                        : "NexBot is unavailable right now. Please try again shortly.",
                    errorAr: timedOut
                        ? "استغرق NexBot وقتاً طويلاً في الرد. حاول مرة أخرى."
                        : "NexBot غير متاح حالياً. حاول مرة أخرى بعد قليل.",
                    ...unknownFallback(),
                },
                { status: 502 }
            );
        }

        const data = await fetchResponse.json().catch(() => null);

        if (!fetchResponse.ok || !data || data.error) {
            // Log the status only. Provider error bodies are not
            // echoed to the client.
            console.error(
                `Gemini API error, HTTP ${fetchResponse.status}.`
            );
            await Promise.race([logLearningQuestion({ message, lang, source: "unknown" }), new Promise((r) => setTimeout(r, 5000))]);
            await Promise.race([recordNexbotStat("unknown", null, lang), new Promise((r) => setTimeout(r, 3000))]);

            return NextResponse.json(
                {
                    error: "NexBot is unavailable right now. Please try again shortly.",
                    errorAr: "NexBot غير متاح حالياً. حاول مرة أخرى بعد قليل.",
                    ...unknownFallback(),
                },
                { status: 502 }
            );
        }

        const parts = data.candidates?.[0]?.content?.parts;
        const text = Array.isArray(parts)
            ? parts
                  .map((part: { text?: unknown }) =>
                      typeof part?.text === "string" ? part.text : ""
                  )
                  .join("")
                  .trim()
            : "";
        if (!text) {
            // Safety-blocked or malformed provider reply: answer
            // honestly instead of failing with a 500.
            await Promise.race([logLearningQuestion({ message, lang, source: "unknown" }), new Promise((r) => setTimeout(r, 3000))]);
            await Promise.race([recordNexbotStat("unknown", null, lang), new Promise((r) => setTimeout(r, 2000))]);
            return NextResponse.json(unknownFallback());
        }
        // A reply based on one visitor's conversation must not become a
        // shared answer to a short, unrelated follow-up from another visitor.
        if (history.length === 0) {
            await Promise.race([cacheAiAnswer(message, lang, text), new Promise((r) => setTimeout(r, 3000))]);
        }
        await Promise.race([logLearningQuestion({ message, lang, source: "ai" }), new Promise((r) => setTimeout(r, 3000))]);
        await Promise.race([recordNexbotStat("ai", null, lang), new Promise((r) => setTimeout(r, 2000))]);
        return NextResponse.json({
            response: text,
            source: "ai",
            suggestions: NEXBOT_INITIAL_SUGGESTIONS[lang],
        });

    } catch (error) {
        console.error("AI Chat Error:", error);
        return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
    }
}
