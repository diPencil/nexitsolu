import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/lib/shared/require-user";
import { parseBody, z } from "@/lib/shared/validation";
import {
    canTransition,
    transitionError,
} from "@/lib/shared/status-transitions";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";

/**
 * Customer accept / reject for their own quotation (item 1).
 * Accept maps to the existing APPROVED status and reject to
 * REJECTED; both are terminal in STATUS_TRANSITIONS.quotation, so
 * only PENDING and SENT quotations can be answered, and an answered
 * quotation can never be answered again. Ownership is checked
 * against the session user id before any write (no IDOR), and the
 * write itself is conditional on the status we read, so a double
 * submit or a concurrent admin change loses with a 409 instead of
 * overwriting a final state.
 */
export async function POST(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const userId = auth.user.id;
        const { id } = await params;
        if (!id || typeof id !== "string" || id.length > 100) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }

        const parsed = await parseBody(
            req,
            z.object({ action: z.enum(["accept", "reject"]) })
        );
        if (!parsed.ok) return parsed.response;
        const target = parsed.data.action === "accept" ? "APPROVED" : "REJECTED";

        const quotation = await prisma.quotation.findUnique({
            where: { id },
            select: {
                id: true,
                quotationNo: true,
                userId: true,
                status: true,
                validUntil: true,
            },
        });
        if (!quotation) {
            return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        if (quotation.userId !== userId) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        // Terminal states are final even for a repeat of the same
        // answer: canTransition allows same-state no-ops for admin
        // edits, but a customer double submit must not re-notify
        // admins or rewrite a closed quotation.
        if (
            quotation.status === "APPROVED" ||
            quotation.status === "REJECTED" ||
            quotation.status === "EXPIRED"
        ) {
            return NextResponse.json(
                {
                    error: "This quotation is closed and can no longer be changed.",
                },
                { status: 409 }
            );
        }
        if (!canTransition("quotation", quotation.status, target)) {
            return NextResponse.json(
                { error: transitionError("quotation", quotation.status, target) },
                { status: 409 }
            );
        }
        if (
            target === "APPROVED" &&
            quotation.validUntil &&
            quotation.validUntil.getTime() < Date.now()
        ) {
            return NextResponse.json(
                {
                    error: "This quotation has passed its valid until date and can no longer be accepted. Please request a new quotation.",
                },
                { status: 409 }
            );
        }

        const updated = await prisma.quotation.updateMany({
            where: { id: quotation.id, userId, status: quotation.status },
            data: { status: target },
        });
        if (updated.count !== 1) {
            return NextResponse.json(
                { error: "This quotation was just updated. Refresh and try again." },
                { status: 409 }
            );
        }

        const who = auth.user.name || auth.user.email || "A customer";
        const accepted = target === "APPROVED";
        await notifyAdmins(
            accepted ? "تم قبول عرض سعر" : "تم رفض عرض سعر",
            accepted ? "Quotation Accepted" : "Quotation Rejected",
            `${accepted ? "قبل" : "رفض"} ${who} عرض السعر ${quotation.quotationNo}`,
            `${who} ${accepted ? "accepted" : "rejected"} quotation ${quotation.quotationNo}`,
            accepted ? "QUOTATION_ACCEPTED" : "QUOTATION_REJECTED"
        );
        await logBusinessActivity(
            {
                id: userId,
                email: auth.user.email ?? null,
                name: auth.user.name ?? null,
                role: auth.user.role ?? undefined,
                username: auth.user.username ?? undefined,
            },
            {
                action: accepted ? "QUOTATION_ACCEPT" : "QUOTATION_REJECT",
                summary: `Quotation ${quotation.quotationNo} ${accepted ? "accepted" : "rejected"} by customer`,
                resourceType: "Quotation",
                resourceId: quotation.id,
                req,
            }
        );

        return NextResponse.json({ id: quotation.id, status: target });
    } catch (error) {
        console.error("Respond to quotation error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
