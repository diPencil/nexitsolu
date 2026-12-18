/**
 * Phase 3: public forms share one error contract with the server:
 * JSON { error, errorAr?, fields? } plus 429 rate-limit bodies.
 * This helper turns a failed response into one clear message in the
 * current UI language, instead of showing raw JSON or a generic
 * failure for every case.
 */
export async function readPublicError(
    res: Response,
    lang: string,
    fallback: string
): Promise<string> {
    try {
        const data = (await res.clone().json()) as {
            error?: unknown
            errorAr?: unknown
            fields?: Record<string, string[]>
        }
        if (lang === "ar" && typeof data.errorAr === "string" && data.errorAr) {
            return data.errorAr
        }
        if (typeof data.error === "string" && data.error) {
            return data.error
        }
    } catch {
        // Non-JSON body: fall through to the caller's fallback.
    }
    return fallback
}
