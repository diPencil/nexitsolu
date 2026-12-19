import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import {
    jsonError,
} from "@/lib/shared/admin-api";
import {
    canTransition,
    parseStatus,
    transitionError,
} from "@/lib/shared/status-transitions";
import { quotationRequestMarker } from "@/lib/shared/conversion-links";
import { findIdByNotesMarker } from "@/lib/shared/marker-search";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";

/**
 * Phase 2 (A-01, C-02): the QuotationRequest lead surface. Public
 * quotation requests were written to a table no admin screen could
 * read. This route lists them, returns one detail, and moves them
 * through the status workflow. There is deliberately no DELETE:
 * leads are closed, never hard-deleted, so sales history survives.
 * Conversion to a quotation lives in ./convert.
 */

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const id = new URL(req.url).searchParams.get("id");
        if (id) {
            const request = await prisma.quotationRequest.findUnique({
                where: { id },
                include: { user: { select: SAFE_USER_SELECT } },
            });
            if (!request) return jsonError("Quotation request not found", 404);
            const convertedId = await findIdByNotesMarker(
                prisma,
                "Quotation",
                quotationRequestMarker(id)
            );
            const converted = convertedId
                ? await prisma.quotation.findUnique({
                      where: { id: convertedId },
                      select: { id: true, quotationNo: true, status: true, amount: true },
                  })
                : null;
            return NextResponse.json({ ...request, convertedQuotation: converted });
        }

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const statusParam = searchParams.get("status");
        let statusFilter: string | undefined;
        if (statusParam && statusParam !== "ALL") {
            const parsedStatus = parseStatus("quotationRequest", statusParam);
            if (!parsedStatus) return jsonError("Invalid status filter. Use PENDING, REVIEWED, QUOTED, CONVERTED, or CLOSED.", 400);
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? { OR: [
                      { name: { contains: search } },
                      { email: { contains: search } },
                      { company: { contains: search } },
                      { service: { contains: search } },
                  ] }
                : {}),
        };
        const [requests, total, statusCounts] = await Promise.all([
            prisma.quotationRequest.findMany({
                where,
                include: { user: { select: SAFE_USER_SELECT } },
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.quotationRequest.count({ where }),
            prisma.quotationRequest.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) { countsByStatus[row.status] = row._count._all; allCount += row._count._all; }
        return listResponse(requests, total, pagination.params, { countsByStatus, allCount });
    } catch (error) {
        console.error("GET quotation requests error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(
            req,
            z.object({
                id: requiredString(100, "Quotation request id"),
                status: optionalString(50, "Status"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const id = parsed.data.id;
        const status = parseStatus("quotationRequest", parsed.data.status);
        if (!status) {
            return jsonError(
                "Invalid status. Use PENDING, REVIEWED, QUOTED, CONVERTED, or CLOSED.",
                400
            );
        }
        const existing = await prisma.quotationRequest.findUnique({ where: { id } });
        if (!existing) return jsonError("Quotation request not found", 404);
        if (!canTransition("quotationRequest", existing.status, status)) {
            return jsonError(
                transitionError("quotationRequest", existing.status, status),
                409
            );
        }
        if (existing.status === status) return NextResponse.json(existing);
        // CONVERTED is set by the conversion endpoint, which creates
        // the quotation in the same transaction. Setting it by hand
        // would claim a conversion that never happened.
        if (status === "CONVERTED") {
            return jsonError(
                "Use Convert to Quotation to mark this request converted, so the quotation is created with it.",
                409
            );
        }

        const updated = await prisma.quotationRequest.update({
            where: { id },
            data: { status },
            include: { user: { select: SAFE_USER_SELECT } },
        });
        await logBusinessActivity(sessionUser(session), {
            action: "QUOTATION_REQUEST_STATUS",
            summary: `Quotation request from ${existing.name} (${existing.email}) moved to ${status}`,
            resourceType: "QuotationRequest",
            resourceId: id,
            req,
        });
        return NextResponse.json(updated);
    } catch (error) {
        console.error("PATCH quotation request error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
