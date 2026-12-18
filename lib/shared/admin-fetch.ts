import { toast } from "sonner"

export interface AdminFetchResult<T> {
    ok: boolean
    data: T | null
    error: string | null
    status: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value)
}

function extractErrorMessage(payload: unknown, status: number): string {
    if (isRecord(payload)) {
        for (const key of ["error", "message", "detail"]) {
            const value = payload[key]
            if (typeof value === "string" && value.trim()) return value
            if (isRecord(value)) {
                const nested = value.message ?? value.error
                if (typeof nested === "string" && nested.trim()) return nested
            }
        }
    }
    if (typeof payload === "string" && payload.trim()) return payload
    return `Request failed (${status})`
}

/**
 * Fetch helper for admin pages. Never throws: network failures and non-OK
 * responses come back as { ok: false, error } so callers can toast the real
 * server message and keep their modal or confirm dialog open.
 */
export async function adminFetch<T = unknown>(
    url: string,
    init?: RequestInit
): Promise<AdminFetchResult<T>> {
    let response: Response
    try {
        response = await fetch(url, init)
    } catch {
        return { ok: false, data: null, error: null, status: 0 }
    }

    let payload: unknown = null
    const text = await response.text().catch(() => "")
    if (text) {
        try {
            payload = JSON.parse(text) as unknown
        } catch {
            payload = text
        }
    }

    if (!response.ok) {
        return {
            ok: false,
            data: null,
            error: extractErrorMessage(payload, response.status),
            status: response.status,
        }
    }

    return { ok: true, data: payload as T | null, error: null, status: response.status }
}

/** Show the server error message when there is one, otherwise the fallback. */
export function toastAdminError(error: string | null | undefined, fallback: string): void {
    toast.error(error && error.trim() ? error : fallback)
}

/**
 * Guard list state against error payloads: anything that is not an array
 * becomes an empty array, so an error object is never stored as a list.
 */
export function ensureArray<T>(data: unknown): T[] {
    return Array.isArray(data) ? (data as T[]) : []
}

/**
 * Parse a value that may be a JSON string array, a real array, or malformed.
 * Always returns a string array and never throws (shippingZones, services).
 */
export function parseJsonStringArray(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.filter((item): item is string => typeof item === "string")
    }
    if (typeof value === "string" && value.trim()) {
        try {
            const parsed: unknown = JSON.parse(value)
            if (Array.isArray(parsed)) {
                return parsed.filter((item): item is string => typeof item === "string")
            }
        } catch {
            return []
        }
    }
    return []
}
