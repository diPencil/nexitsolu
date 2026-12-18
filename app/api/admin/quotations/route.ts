import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import {
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api";
import { computeDocumentTotals } from "@/lib/shared/document-totals";
import {
    canTransition,
    parseStatus,
    transitionError,
} from "@/lib/shared/status-transitions";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { nullableString, optionalDate, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { issueNumber, numberWasIssued, recordManualNumber } from "@/lib/shared/numbering";

// Phase 1: an APPROVED quotation is locked. Correction happens through
// a new quotation, never by editing or deleting the approved record.
function lockedError() {
    return jsonError(
        "This quotation is APPROVED and is locked. It cannot be edited or deleted. Create a new quotation to correct it.",
        409
    );
}

const quotationCreateSchema = z.object({
    quotationNo: optionalString(100, "Quotation number"),
    userId: requiredString(100, "Customer"),
    items: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
    discount: z.union([z.number(), z.string()]).optional(),
    tax: z.union([z.number(), z.string()]).optional(),
    notes: nullableString(10000, "Notes"),
    validUntil: optionalDate("Valid-until date"),
});
const quotationPatchSchema = z.object({
    id: requiredString(100, "Quotation id"),
    status: optionalString(50, "Status"),
    items: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
    discount: z.union([z.number(), z.string()]).optional(),
    tax: z.union([z.number(), z.string()]).optional(),
    amount: z.unknown().optional(),
    subtotal: z.unknown().optional(),
    notes: nullableString(10000, "Notes"),
    validUntil: z
        .union([z.string(), z.null(), z.undefined()])
        .transform((value, ctx) => {
            if (value === undefined) return undefined;
            if (value === null || value.trim() === "") return null;
            const date = new Date(value);
            if (Number.isNaN(date.getTime())) {
                ctx.addIssue({ code: "custom", message: "Invalid valid-until date" });
                return z.NEVER;
            }
            return date;
        }),
});

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const statusParam = searchParams.get("status");
        let statusFilter: string | undefined;
        if (statusParam && statusParam !== "ALL") {
            const parsedStatus = parseStatus("quotation", statusParam);
            if (!parsedStatus) {
                return jsonError("Invalid quotation status filter. Use PENDING, SENT, APPROVED, REJECTED, or EXPIRED.", 400);
            }
            statusFilter = parsedStatus;
        }
        const { search } = pagination.params;
        const where = {
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(search
                ? {
                      OR: [
                          { quotationNo: { contains: search } },
                          { user: { name: { contains: search } } },
                          { user: { email: { contains: search } } },
                      ],
                  }
                : {}),
        };
        const [quotations, total, statusCounts] = await Promise.all([
            prisma.quotation.findMany({
                where,
                include: { user: { select: SAFE_USER_SELECT } },
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.quotation.count({ where }),
            prisma.quotation.groupBy({ by: ["status"], _count: { _all: true } }),
        ]);
        const countsByStatus: Record<string, number> = {};
        let allCount = 0;
        for (const row of statusCounts) {
            countsByStatus[row.status] = row._count._all;
            allCount += row._count._all;
        }
        return listResponse(quotations, total, pagination.params, {
            countsByStatus,
            allCount,
        });
    } catch (error) {
        console.error("GET quotations error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        // Phase 3: zod schema strips unknown fields. The
        // quotation number is optional: blank means the server
        // issues the next sequential number in the transaction.
        const parsed = await parseBody(req, quotationCreateSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const manualQuotationNo = body.quotationNo ?? null;
        const userId = body.userId;
        // Server recomputes totals from line items; sent amount and
        // subtotal are ignored (B-03). New quotations start PENDING.
        const computed = computeDocumentTotals(body.items, body.discount, body.tax);
        if (!computed.ok) return jsonError(computed.error, 400);
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        });
        if (!user) return jsonError("Customer not found", 404);
        const validUntil = body.validUntil ?? null;
        let quotation = null;
        let quotationNo = manualQuotationNo ?? "";
        for (let attempt = 0; attempt < 10 && !quotation; attempt++) {
            try {
                quotation = await prisma.$transaction(async (tx) => {
                    if (manualQuotationNo) {
                        if (await numberWasIssued(tx, "quotation", manualQuotationNo)) {
                            throw new Error("NUMBER_ALREADY_ISSUED");
                        }
                        quotationNo = manualQuotationNo;
                        await recordManualNumber(tx, "quotation", quotationNo, auth.user);
                    } else {
                        quotationNo = await issueNumber(tx, "quotation", auth.user);
                    }
                    return tx.quotation.create({

            data: {
                quotationNo,
                userId,
                amount: computed.totals.amount,
                notes: body.notes ?? null,
                items: computed.totals.items,
                subtotal: computed.totals.subtotal,
                discount: computed.totals.discount,
                tax: computed.totals.tax,
                validUntil,
                status: "PENDING",
                    },
                    });
                });
            } catch (error) {
                if (error instanceof Error && error.message === "NUMBER_ALREADY_ISSUED") {
                    return jsonError(
                        "That quotation number was already issued before and cannot be reused. Leave the number blank to issue the next one.",
                        409
                    );
                }
                if (prismaErrorCode(error) === "P2002" && !manualQuotationNo && attempt < 9) {
                    continue;
                }
                throw error;
            }
        }
        if (!quotation) return jsonError("Could not generate a quotation number", 500);
        await logBusinessActivity(sessionUser(session), {
            action: "QUOTATION_CREATE",
            summary: `Created quotation ${quotation.quotationNo}`,
            resourceType: "Quotation",
            resourceId: quotation.id,
            req,
        });
        return NextResponse.json(quotation);
    } catch (error) {
        if (prismaErrorCode(error) === "P2002") {
            return jsonError("A quotation with this number already exists", 409);
        }
        console.error("POST quotation error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const parsed = await parseBody(req, quotationPatchSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const id = body.id;
        const existing = await prisma.quotation.findUnique({ where: { id } });
        if (!existing) return jsonError("Quotation not found", 404);

        // Allowlist only (B-05): id, quotationNo, userId, createdAt and
        // any other sent field can never reach Prisma through PATCH.
        const touchesMoney =
            body.items !== undefined ||
            body.discount !== undefined ||
            body.tax !== undefined ||
            body.amount !== undefined ||
            body.subtotal !== undefined;
        const touchesOther =
            body.notes !== undefined || body.validUntil !== undefined;
        let status: string | undefined;
        if (body.status !== undefined && body.status !== "") {
            const parsedStatus = parseStatus("quotation", body.status);
            if (!parsedStatus) {
                return jsonError(
                    "Invalid quotation status. Use PENDING, SENT, APPROVED, REJECTED, or EXPIRED.",
                    400
                );
            }
            status = parsedStatus;
        }
        const statusOnlyNoop =
            status === existing.status && !touchesMoney && !touchesOther;
        if (existing.status === "APPROVED" && !statusOnlyNoop) {
            return lockedError();
        }
        if (status && !canTransition("quotation", existing.status, status)) {
            return jsonError(transitionError("quotation", existing.status, status), 409);
        }
        if (statusOnlyNoop) return NextResponse.json(existing);

        const data: Record<string, unknown> = {};
        if (status) data.status = status;
        if (touchesMoney) {
            const items = body.items !== undefined ? body.items : existing.items;
            const discount = body.discount !== undefined ? body.discount : existing.discount ?? 0;
            const tax = body.tax !== undefined ? body.tax : existing.tax ?? 0;
            const computed = computeDocumentTotals(items, discount, tax);
            if (!computed.ok) return jsonError(computed.error, 400);
            data.items = computed.totals.items;
            data.subtotal = computed.totals.subtotal;
            data.discount = computed.totals.discount;
            data.tax = computed.totals.tax;
            data.amount = computed.totals.amount;
        }
        if (body.notes !== undefined) {
            data.notes = body.notes;
        }
        if (body.validUntil !== undefined) {
            data.validUntil = body.validUntil;
        }
        const quotation = await prisma.quotation.update({
            where: { id },
            data: data as any,
        });
        await logBusinessActivity(sessionUser(session), {
            action: "QUOTATION_UPDATE",
            summary: `Updated quotation ${quotation.quotationNo}`,
            resourceType: "Quotation",
            resourceId: quotation.id,
            req,
        });
        return NextResponse.json(quotation);
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Quotation not found", 404);
        console.error("PATCH quotation error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        const id = new URL(req.url).searchParams.get("id");
        if (!id) return jsonError("Missing id", 400);
        const existing = await prisma.quotation.findUnique({
            where: { id },
            select: { quotationNo: true, status: true },
        });
        if (!existing) return jsonError("Quotation not found", 404);
        if (existing.status === "APPROVED") return lockedError();
        await prisma.quotation.delete({ where: { id } });
        await logBusinessActivity(sessionUser(session), {
            action: "QUOTATION_DELETE",
            summary: `Deleted quotation ${existing.quotationNo}`,
            resourceType: "Quotation",
            resourceId: id,
            req,
        });
        return new NextResponse("Deleted", { status: 200 });
    } catch (error) {
        if (prismaErrorCode(error) === "P2025") return jsonError("Quotation not found", 404);
        console.error("DELETE quotation error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
