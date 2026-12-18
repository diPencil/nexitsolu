import { NextResponse } from "next/server";
import { z } from "zod";

/**
 * Phase 3 (R-15, B-24): zod schemas on admin and public mutation
 * routes. Every schema strips unknown keys by default, so a sent
 * field that is not in the schema can never reach Prisma. That is
 * the mass-assignment kill switch: routes read only validated,
 * allowlisted data.
 *
 * Error contract: 400 with { error, fields } where error names the
 * first problem for toasts and fields maps each bad field to its
 * messages. Malformed JSON and non-object bodies are also 400,
 * never 500.
 */

export type ParsedSchema<T> =
    | { ok: true; data: T }
    | { ok: false; response: NextResponse };

export function validationErrorResponse(error: z.ZodError): NextResponse {
    const fields: Record<string, string[]> = {};
    for (const issue of error.issues) {
        const key = issue.path.length > 0 ? issue.path.join(".") : "body";
        if (!fields[key]) fields[key] = [];
        fields[key].push(issue.message);
    }
    const first = error.issues[0];
    const firstKey =
        first && first.path.length > 0 ? first.path.join(".") : null;
    const message = first
        ? firstKey
            ? `${firstKey}: ${first.message}`
            : first.message
        : "Validation failed";
    return NextResponse.json({ error: message, fields }, { status: 400 });
}

/**
 * R2 (B2-12): request bodies are size-capped before parsing, so an
 * oversized JSON payload is a 413 instead of memory and CPU spent
 * inside req.json(). 1 MB is far above every legitimate form and
 * admin document payload in this app (the largest schema field is
 * a 20k character description).
 */
export const MAX_BODY_BYTES = 1024 * 1024;

export async function readBodyText(
    req: Request
): Promise<{ ok: true; text: string } | { ok: false; response: NextResponse }> {
    const declared = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Request body is too large" },
                { status: 413 }
            ),
        };
    }
    const text = await req.text();
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Request body is too large" },
                { status: 413 }
            ),
        };
    }
    return { ok: true, text };
}

/** Parse a JSON object body and validate it against a zod schema. */
export async function parseBody<S extends z.ZodTypeAny>(
    req: Request,
    schema: S
): Promise<ParsedSchema<z.infer<S>>> {
    const raw = await readBodyText(req);
    if (!raw.ok) return raw;
    let value: unknown;
    try {
        value = JSON.parse(raw.text);
    } catch {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Invalid JSON body", fields: { body: ["Invalid JSON body"] } },
                { status: 400 }
            ),
        };
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return {
            ok: false,
            response: NextResponse.json(
                {
                    error: "Request body must be a JSON object",
                    fields: { body: ["Request body must be a JSON object"] },
                },
                { status: 400 }
            ),
        };
    }
    const result = schema.safeParse(value);
    if (!result.success) {
        return { ok: false, response: validationErrorResponse(result.error) };
    }
    return { ok: true, data: result.data };
}

/** Validate an already-parsed value (bulk arrays, query objects). */
export function parseValue<S extends z.ZodTypeAny>(
    value: unknown,
    schema: S
): ParsedSchema<z.infer<S>> {
    const result = schema.safeParse(value);
    if (!result.success) {
        return { ok: false, response: validationErrorResponse(result.error) };
    }
    return { ok: true, data: result.data };
}

// ------------------------------------------------------------------
// Shared field schemas. They deliberately accept what the existing
// forms already send (numbers as numeric strings, blank meaning
// "not provided") while rejecting wrong types, so validation
// hardens the routes without breaking the current UI.
// ------------------------------------------------------------------

/** Trimmed required string with a length cap. */
export function requiredString(max = 500, label = "This field") {
    return z
        .string({ message: `${label} is required` })
        .trim()
        .min(1, `${label} is required`)
        .max(max, `${label} must be ${max} characters or less`);
}

/**
 * Optional string: missing, null, or blank becomes undefined.
 * A non-string value (object, array, number) is a 400.
 */
export function optionalString(max = 500, label = "This field") {
    return z
        .union([
            z.string().max(max, `${label} must be ${max} characters or less`),
            z.null(),
            z.undefined(),
        ])
        .transform((value) => {
            if (typeof value !== "string") return undefined;
            const trimmed = value.trim();
            return trimmed === "" ? undefined : trimmed;
        });
}

/** Optional string that keeps an explicit null (clear the field). */
export function nullableString(max = 500, label = "This field") {
    return z
        .union([
            z.string().max(max, `${label} must be ${max} characters or less`),
            z.null(),
            z.undefined(),
        ])
        .transform((value) => {
            if (value === undefined) return undefined;
            if (value === null) return null;
            const trimmed = value.trim();
            return trimmed === "" ? null : trimmed;
        });
}

export const emailField = z
    .string({ message: "A valid email is required" })
    .trim()
    .toLowerCase()
    .max(320, "Email must be 320 characters or less")
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "A valid email is required");

/**
 * Number from a number or numeric string; blank, null, and missing
 * become undefined. Booleans, objects, and NaN are rejected, so a
 * malformed money value is a 400 instead of NaN reaching Prisma.
 */
export function optionalNumber(label = "This field") {
    return z
        .union([z.number(), z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined || value === null) return undefined;
            if (typeof value === "string" && value.trim() === "") return undefined;
            const parsed = typeof value === "number" ? value : Number(value);
            if (!Number.isFinite(parsed)) {
                ctx.addIssue({
                    code: "custom",
                    message: `${label} must be a number`,
                });
                return z.NEVER;
            }
            return parsed;
        });
}

/** Required number (number or numeric string), finite only. */
export function requiredNumber(label = "This field") {
    return z
        .union([z.number(), z.string()], { message: `${label} is required` })
        .transform((value, ctx) => {
            if (typeof value === "string" && value.trim() === "") {
                ctx.addIssue({ code: "custom", message: `${label} is required` });
                return z.NEVER;
            }
            const parsed = typeof value === "number" ? value : Number(value);
            if (!Number.isFinite(parsed)) {
                ctx.addIssue({
                    code: "custom",
                    message: `${label} must be a number`,
                });
                return z.NEVER;
            }
            return parsed;
        });
}

/** Optional boolean, also accepting "true" and "false" strings. */
export function optionalBoolean(label = "This field") {
    return z
        .union([z.boolean(), z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined || value === null) return undefined;
            if (typeof value === "boolean") return value;
            const normalized = value.trim().toLowerCase();
            if (normalized === "true") return true;
            if (normalized === "false") return false;
            if (normalized === "") return undefined;
            ctx.addIssue({
                code: "custom",
                message: `${label} must be true or false`,
            });
            return z.NEVER;
        });
}

/** Optional ISO date string; blank or null becomes undefined. */
export function optionalDate(label = "Date") {
    return z
        .union([z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined || value === null || value.trim() === "") {
                return undefined;
            }
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) {
                ctx.addIssue({
                    code: "custom",
                    message: `${label} is not a valid date`,
                });
                return z.NEVER;
            }
            return date;
        });
}

/** Status or enum value, case-insensitive, blank becomes undefined. */
export function optionalEnum<T extends readonly [string, ...string[]]>(
    values: T,
    label = "Status"
) {
    return z
        .union([z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined || value === null || value.trim() === "") {
                return undefined;
            }
            const normalized = value.trim().toUpperCase();
            if (!(values as readonly string[]).includes(normalized)) {
                ctx.addIssue({
                    code: "custom",
                    message: `Invalid ${label.toLowerCase()}. Use ${values.join(", ")}.`,
                });
                return z.NEVER;
            }
            return normalized as T[number];
        });
}

export { z };
