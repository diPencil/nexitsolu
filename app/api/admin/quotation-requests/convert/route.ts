import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import {
    jsonError,
    prismaErrorCode,
} from "@/lib/shared/admin-api";
import { computeDocumentTotals } from "@/lib/shared/document-totals";
import {
    quotationRequestMarker,
    withMarker,
} from "@/lib/shared/conversion-links";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { nullableString, optionalDate, optionalString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { issueNumber } from "@/lib/shared/numbering";
import { findIdByNotesMarker } from "@/lib/shared/marker-search";

/**
 * Phase 2 (C-10): convert a quotation request lead into a real
 * Quotation. The quotation is prefilled from the lead (service as
 * the first line, message in the notes) and the admin confirms the
 * customer and the money, because a lead carries no prices.
 *
 * Double-conversion guard, no schema change: the request moves to
 * CONVERTED in the same transaction, and the quotation notes carry
 * the structured marker [quotation-request:<id>]. Either signal
 * blocks a second conversion with 409.
 *
 * Quotation.userId is required, so the customer must exist: the
 * admin picks one, or the lead email is matched to an account. A
 * guest lead with no account returns 409 telling the admin to pick
 * or create the customer first; no account is invented here.
 */
export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const parsed = await parseBody(
            req,
            z.object({
                id: requiredString(100, "Quotation request id"),
                userId: optionalString(100, "Customer"),
                items: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
                price: z.union([z.number(), z.string()]).optional(),
                discount: z.union([z.number(), z.string()]).optional(),
                tax: z.union([z.number(), z.string()]).optional(),
                notes: nullableString(10000, "Notes"),
                validUntil: optionalDate("Valid-until date"),
            })
        );
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const id = body.id;

        const request = await prisma.quotationRequest.findUnique({ where: { id } });
        if (!request) return jsonError("Quotation request not found", 404);

        const marker = quotationRequestMarker(id);
        const alreadyId = await findIdByNotesMarker(
            prisma,
            "Quotation",
            marker
        );
        const already = alreadyId
            ? await prisma.quotation.findUnique({
                  where: { id: alreadyId },
                  select: { id: true, quotationNo: true },
              })
            : null;
        if (request.status === "CONVERTED" || already) {
            return jsonError(
                already
                    ? `This request was already converted to quotation ${already.quotationNo}. Converting again would duplicate it.`
                    : "This request is already marked CONVERTED and cannot be converted again.",
                409
            );
        }
        if (request.status === "CLOSED") {
            return jsonError(
                "This request is CLOSED. Reopen it before converting it to a quotation.",
                409
            );
        }

        // Resolve the customer: explicit pick, linked user, then an
        // account with the lead email. Never invent an account.
        let userId = body.userId || request.userId || null;
        if (!userId) {
            const byEmail = await prisma.user.findUnique({
                where: { email: request.email },
                select: { id: true },
            });
            userId = byEmail?.id ?? null;
        }
        if (!userId) {
            return jsonError(
                `No customer account exists for ${request.email}. Pick an existing customer or create the customer first, then convert.`,
                409
            );
        }
        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        });
        if (!user) return jsonError("Customer not found", 404);

        // Line items: admin-confirmed, or one prefilled line from the
        // requested service at a price the admin supplied.
        const rawItems = Array.isArray(body.items) && body.items.length > 0
            ? body.items
            : [{
                description: request.service || "Requested service",
                price: body.price,
                quantity: 1,
            }];
        const computed = computeDocumentTotals(rawItems, body.discount, body.tax);
        if (!computed.ok) {
            return jsonError(
                `${computed.error}. A lead has no prices, so enter the quotation amount when converting.`,
                400
            );
        }
        const validUntil = body.validUntil ?? null;

        const notes = withMarker(
            body.notes
                ? body.notes
                : `Lead: ${request.name}${request.company ? ` (${request.company})` : ""}, ${request.email}${request.phone ? `, ${request.phone}` : ""}. Message: ${request.message}`,
            marker,
            `Converted from quotation request by ${request.name} (${request.email}).`
        );

        let quotation = null;
        for (let attempt = 0; attempt < 10 && !quotation; attempt++) {
            try {
                quotation = await prisma.$transaction(async (tx) => {
                    // Claim the conversion first: only one caller can
                    // move the request out of its current status.
                    const claimed = await tx.quotationRequest.updateMany({
                        where: { id, status: request.status },
                        data: { status: "CONVERTED", userId },
                    });
                    if (claimed.count !== 1) {
                        throw new Error("CONVERSION_CONFLICT");
                    }
                    const quotationNo = await issueNumber(tx, "quotation", auth.user);
                    return tx.quotation.create({
                        data: {
                            quotationNo,
                            userId: userId as string,
                            amount: computed.totals.amount,
                            notes,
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
                if (error instanceof Error && error.message === "CONVERSION_CONFLICT") {
                    return jsonError(
                        "This request was just converted or changed by someone else. Refresh and check the quotations list.",
                        409
                    );
                }
                if (prismaErrorCode(error) === "P2002" && attempt < 9) continue;
                throw error;
            }
        }
        if (!quotation) return jsonError("Could not generate a quotation number", 500);

        await logBusinessActivity(sessionUser(session), {
            action: "QUOTATION_REQUEST_CONVERT",
            summary: `Converted quotation request from ${request.name} (${request.email}) to quotation ${quotation.quotationNo}, ${quotation.amount} EGP`,
            resourceType: "Quotation",
            resourceId: quotation.id,
            req,
        });
        return NextResponse.json(
            { quotation, requestStatus: "CONVERTED" },
            { status: 201 }
        );
    } catch (error) {
        console.error("Convert quotation request error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
