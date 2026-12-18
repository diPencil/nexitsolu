import { NextResponse } from "next/server";

/**
 * Phase 3 (A-04, B-14, C-09): server pagination and search for
 * admin lists, without breaking existing callers.
 *
 * Contract:
 * - With `?page=N` (1-based) and optional `?pageSize=M`
 *   (default 20, max 100) the response is an envelope:
 *   { items, total, page, pageSize, totalPages, summary? }.
 *   `summary` carries whole-list counts and totals computed on
 *   the server, so dashboard cards stay honest when only one
 *   page is loaded.
 * - Without `page`, the response keeps the legacy bare-array
 *   shape that pickers and other existing callers expect. It is
 *   still bounded (LEGACY_LIST_CAP) and `search` still applies,
 *   so no list endpoint returns an unbounded table any more.
 * - `search` is a trimmed substring, capped at 100 characters.
 * - Malformed page or pageSize values are a 400 with field
 *   errors, never a NaN reaching Prisma.
 */

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const LEGACY_LIST_CAP = 500;
/** R3 (B2-29): page numbers are capped so skip stays bounded. */
export const MAX_PAGE = 10000;

export type PaginationParams = {
    /** True when the caller asked for the paginated envelope. */
    paginated: boolean;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
    search: string;
};

type ParsedPagination =
    | { ok: true; params: PaginationParams }
    | { ok: false; response: NextResponse };

function badParam(field: string, message: string): NextResponse {
    return NextResponse.json(
        { error: `${field}: ${message}`, fields: { [field]: [message] } },
        { status: 400 }
    );
}

export function parsePagination(
    searchParams: URLSearchParams
): ParsedPagination {
    const pageRaw = searchParams.get("page");
    const pageSizeRaw =
        searchParams.get("pageSize") ?? searchParams.get("limit");
    const search = (searchParams.get("search") ?? searchParams.get("q") ?? "")
        .trim()
        .slice(0, 100);

    if (pageRaw === null && pageSizeRaw === null) {
        return {
            ok: true,
            params: {
                paginated: false,
                page: 1,
                pageSize: LEGACY_LIST_CAP,
                skip: 0,
                take: LEGACY_LIST_CAP,
                search,
            },
        };
    }

    let page = 1;
    if (pageRaw !== null && pageRaw.trim() !== "") {
        const parsed = Number(pageRaw);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_PAGE) {
            return {
                ok: false,
                response: badParam(
                    "page",
                    `Page must be a whole number between 1 and ${MAX_PAGE}`
                ),
            };
        }
        page = parsed;
    }

    let pageSize = DEFAULT_PAGE_SIZE;
    if (pageSizeRaw !== null && pageSizeRaw.trim() !== "") {
        const parsed = Number(pageSizeRaw);
        if (!Number.isInteger(parsed) || parsed < 1) {
            return {
                ok: false,
                response: badParam(
                    "pageSize",
                    "Page size must be a whole number of 1 or more"
                ),
            };
        }
        pageSize = Math.min(parsed, MAX_PAGE_SIZE);
    }

    return {
        ok: true,
        params: {
            paginated: true,
            page,
            pageSize,
            skip: (page - 1) * pageSize,
            take: pageSize,
            search,
        },
    };
}

/** Envelope response for a paginated list. */
export function paginatedResponse<T>(
    items: T[],
    total: number,
    params: PaginationParams,
    summary?: Record<string, unknown>,
    headers?: Record<string, string>
): NextResponse {
    return NextResponse.json(
        {
            items,
            total,
            page: params.page,
            pageSize: params.pageSize,
            totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
            ...(summary ? { summary } : {}),
        },
        headers ? { headers } : undefined
    );
}

/**
 * Respond in the shape the caller asked for: envelope when
 * paginated, legacy bare array otherwise.
 */
export function listResponse<T>(
    items: T[],
    total: number,
    params: PaginationParams,
    summary?: Record<string, unknown>,
    headers?: Record<string, string>
): NextResponse {
    if (!params.paginated) {
        return NextResponse.json(items, headers ? { headers } : undefined);
    }
    return paginatedResponse(items, total, params, summary, headers);
}
