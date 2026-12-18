"use client"

import { Button } from "@/components/ui/actions/button"

/**
 * Phase 3: shared pager for admin lists. Reuses the existing
 * button styling, renders nothing when everything fits on one
 * page, and speaks both languages. Server pagination lives in
 * lib/shared/pagination.ts; this is only the control.
 */
export function AdminPagination({
    page,
    totalPages,
    total,
    lang,
    onPageChange,
}: {
    page: number
    totalPages: number
    total: number
    lang: string
    onPageChange: (page: number) => void
}) {
    if (totalPages <= 1) return null
    const ar = lang === "ar"
    return (
        <nav aria-label={ar ? "تصفح الصفحات" : "Pagination"} className="flex items-center justify-between gap-4 pt-4">
            <span className="text-sm text-muted-foreground">
                {ar
                    ? `صفحة ${page} من ${totalPages}، الإجمالي ${total}`
                    : `Page ${page} of ${totalPages}, ${total} total`}
            </span>
            <div className="flex items-center gap-2">
                <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                    className="rounded-2xl"
                >
                    {ar ? "السابق" : "Previous"}
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(page + 1)}
                    className="rounded-2xl"
                >
                    {ar ? "التالي" : "Next"}
                </Button>
            </div>
        </nav>
    )
}

/** Shape of a paginated admin list response (see lib/shared/pagination.ts). */
export type PaginatedList<T> = {
    items?: T[]
    total?: number
    page?: number
    pageSize?: number
    totalPages?: number
    summary?: Record<string, unknown>
}
