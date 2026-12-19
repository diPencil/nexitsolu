import { NextResponse } from "next/server";

/**
 * Shared Phase 0 guards for admin API routes.
 * Error contract: every error response is JSON { error: string }.
 * Delete and rename guards return 409 with the real reference counts so
 * the dashboard can show exactly why an action was blocked.
 */

export function jsonError(error: string, status: number): NextResponse {
    return NextResponse.json({ error }, { status });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

type ParsedBody =
    | { ok: true; body: Record<string, unknown> }
    | { ok: false; response: NextResponse };

/**
 * R2 (B2-12): same 1 MB body cap as lib/shared/validation, applied
 * to the manual parsers so no route reads an unbounded body.
 */
const MAX_BODY_BYTES = 1024 * 1024;

async function readCappedText(
    req: Request
): Promise<{ ok: true; text: string } | { ok: false; response: NextResponse }> {
    const declared = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
        return { ok: false, response: jsonError("Request body is too large", 413) };
    }
    const text = await req.text();
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
        return { ok: false, response: jsonError("Request body is too large", 413) };
    }
    return { ok: true, text };
}

/** Parse a JSON object body; malformed JSON or a non-object body is a 400, not a 500. */
export async function readJsonBody(req: Request): Promise<ParsedBody> {
    const raw = await readCappedText(req);
    if (!raw.ok) return raw;
    let value: unknown;
    try {
        value = JSON.parse(raw.text);
    } catch {
        return { ok: false, response: jsonError("Invalid JSON body", 400) };
    }
    if (!isRecord(value)) {
        return { ok: false, response: jsonError("Request body must be a JSON object", 400) };
    }
    return { ok: true, body: value };
}

type ParsedValue =
    | { ok: true; value: unknown }
    | { ok: false; response: NextResponse };

/** Parse any JSON body (object or array, for seed-style bulk creates). */
export async function readJsonValue(req: Request): Promise<ParsedValue> {
    const raw = await readCappedText(req);
    if (!raw.ok) return raw;
    try {
        return { ok: true, value: JSON.parse(raw.text) };
    } catch {
        return { ok: false, response: jsonError("Invalid JSON body", 400) };
    }
}

export type ReferenceCount = {
    /** Singular label, for example "order". */
    one: string;
    /** Plural label, for example "orders". */
    many: string;
    count: number;
};

/** "3 orders, 1 invoice" for the references that actually exist. */
export function referenceSummary(refs: ReferenceCount[]): string {
    return refs
        .filter((ref) => ref.count > 0)
        .map((ref) => `${ref.count} ${ref.count === 1 ? ref.one : ref.many}`)
        .join(", ");
}

export function hasReferences(refs: ReferenceCount[]): boolean {
    return refs.some((ref) => ref.count > 0);
}

/**
 * 409 for a delete or rename that would orphan or destroy referenced
 * records. The message names the reference counts and, when the entity
 * has a status or active flag, suggests deactivating instead.
 */
export function referenceConflict(
    action: string,
    refs: ReferenceCount[],
    suggestion?: string
): NextResponse {
    const summary = referenceSummary(refs);
    const base = summary
        ? `Cannot ${action} because it is referenced by ${summary}.`
        : `Cannot ${action} because it is still referenced.`;
    return jsonError(suggestion ? `${base} ${suggestion}` : base, 409);
}

/**
 * Safely parse a stored string array such as Product.shippingZones, which
 * is a JSON array kept in a String column. Malformed legacy values fall
 * back to a comma split with brackets and quotes stripped, so a guard
 * check never crashes on bad stored data (C-17).
 */
export function parseStoredStringArray(raw: string | null | undefined): string[] {
    if (!raw) return [];
    try {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.filter((item): item is string => typeof item === "string");
        }
        if (typeof parsed === "string") return [parsed];
        return [];
    } catch {
        return raw
            .split(",")
            .map((part) => part.trim().replace(/^[[{"']+|[\]}"']+$/g, "").trim())
            .filter((part) => part.length > 0);
    }
}

/** Finite number from a number or numeric string; null for anything else. */
export function finiteNumber(value: unknown): number | null {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

/** Trimmed non-empty string, or null. */
export function cleanString(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
}

/** Prisma error code such as P2002 or P2025, when present. */
export function prismaErrorCode(error: unknown): string | undefined {
    if (isRecord(error) && typeof error.code === "string") return error.code;
    return undefined;
}

/** User role and status allowlists, matching the Prisma Role enum and User.status values. */
export const USER_ROLES = ["ADMIN", "CUSTOMER", "COMPANY"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const USER_STATUSES = ["ACTIVE", "BLOCKED", "PENDING_VERIFICATION"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

/** Normalized role, or null when the value is not an allowed role. */
export function parseUserRole(value: unknown): UserRole | null {
    if (typeof value !== "string") return null;
    const normalized = value.trim().toUpperCase();
    return (USER_ROLES as readonly string[]).includes(normalized)
        ? (normalized as UserRole)
        : null;
}

/** Normalized status, or null when the value is not a known user status. */
export function parseUserStatus(value: unknown): UserStatus | null {
    if (typeof value !== "string") return null;
    const normalized = value.trim().toUpperCase();
    return (USER_STATUSES as readonly string[]).includes(normalized)
        ? (normalized as UserStatus)
        : null;
}

/** Boolean from a boolean or "true"/"false" string; null for anything else. */
export function parseBoolean(value: unknown): boolean | null {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
        const normalized = value.trim().toLowerCase();
        if (normalized === "true") return true;
        if (normalized === "false") return false;
    }
    return null;
}

/**
 * Phase 2 (C-26): image and file URLs are validated before storage.
 * Accepted: absolute http or https URLs and site-relative paths.
 * Rejected: javascript:, data:, protocol-relative, and free text
 * that would rot or break rendering later. Empty means no image.
 */
export function isValidMediaUrl(value: unknown): boolean {
    if (typeof value !== "string") return false;
    const url = value.trim();
    if (!url) return false;
    if (url.startsWith("/") && !url.startsWith("//")) return true;
    try {
        const parsed = new URL(url);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
}

/** Validate a comma-separated gallery string; null when valid. */
export function galleryUrlError(value: unknown): string | null {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value !== "string") return "Gallery must be a comma-separated list of image URLs";
    const urls = value.split(",").map((part) => part.trim()).filter(Boolean);
    if (urls.some((url) => !isValidMediaUrl(url))) {
        return "Every gallery image must be an http://, https://, or site-relative URL";
    }
    return null;
}
