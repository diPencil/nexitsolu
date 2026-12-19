import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/lib/shared/require-user";

/**
 * Customer portal quotations (item 1): the signed in user sees only
 * quotations issued to their own account (Quotation.userId) and
 * quotation requests linked to their account, plus older requests
 * submitted with the same email before they had an account
 * (QuotationRequest.userId is nullable, email is always stored).
 * Ownership is derived from the session only, never from the URL.
 */
export async function GET() {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const userId = auth.user.id;

        let email = auth.user.email?.trim() || null;
        if (!email) {
            const me = await prisma.user.findUnique({
                where: { id: userId },
                select: { email: true },
            });
            email = me?.email?.trim() || null;
        }

        const requestWhere = email
            ? {
                  OR: [
                      { userId },
                      { userId: null, email },
                      { userId: null, email: email.toLowerCase() },
                  ],
              }
            : { userId };

        const [quotations, requests] = await Promise.all([
            prisma.quotation.findMany({
                where: { userId },
                orderBy: { createdAt: "desc" },
                take: 100,
                select: {
                    id: true,
                    quotationNo: true,
                    amount: true,
                    status: true,
                    notes: true,
                    items: true,
                    subtotal: true,
                    discount: true,
                    tax: true,
                    validUntil: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),
            prisma.quotationRequest.findMany({
                where: requestWhere,
                orderBy: { createdAt: "desc" },
                take: 100,
                select: {
                    id: true,
                    name: true,
                    email: true,
                    phone: true,
                    company: true,
                    service: true,
                    message: true,
                    status: true,
                    createdAt: true,
                    updatedAt: true,
                },
            }),
        ]);

        return NextResponse.json({ quotations, requests });
    } catch (error) {
        console.error("Fetch profile quotations error:", error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
