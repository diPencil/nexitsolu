import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/shared/require-admin";
import { logBusinessActivity, sessionUser } from "@/lib/activity/log-business-activity";

export async function PATCH(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        // Phase 2 (A-42): conversation messages are never rewritten
        // in place, by an admin or anyone else. Reply with a new
        // message so the thread stays honest.
        return NextResponse.json(
            { error: "Review messages cannot be edited. Send a new reply instead." },
            { status: 409 }
        );
    } catch (error) {
        console.error("[REVIEW_MESSAGE_PATCH]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}

export async function DELETE(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const existing = await prisma.reviewMessage.findUnique({
            where: { id },
            select: { role: true },
        });
        if (!existing) {
            return NextResponse.json({ error: "Message not found" }, { status: 404 });
        }
        if (existing.role !== "ADMIN") {
            return NextResponse.json(
                { error: "Customer messages cannot be deleted by an admin. Hide the review instead." },
                { status: 409 }
            );
        }
        await prisma.reviewMessage.delete({
            where: { id }
        });
        await logBusinessActivity(sessionUser(session), {
            action: "REVIEW_MESSAGE_DELETE",
            summary: `Deleted admin review message ${id}`,
            resourceType: "ReviewMessage",
            resourceId: id,
            req,
        });

        return new NextResponse(null, { status: 204 });
    } catch (error) {
        console.error("[REVIEW_MESSAGE_DELETE]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
