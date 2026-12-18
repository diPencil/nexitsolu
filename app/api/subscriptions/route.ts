import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import { withEffectiveStatus } from "@/lib/subscriptions/subscription-expiry";

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        // Phase 2: return the full history with the effective
        // status, so an expired plan shows EXPIRED instead of
        // looking active or silently disappearing. Access checks
        // must use effectiveStatus, never the stored status alone.
        const subscriptions = await prisma.subscription.findMany({
            where: {
                userId: (session.user as any).id,
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        return NextResponse.json((subscriptions || []).map((sub) => withEffectiveStatus(sub)));
    } catch (error) {
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
