import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/lib/shared/require-user";

export async function GET() {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const userId = auth.user.id;

        const user = await prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                isSupportClosed: true,
                closedReason: true,
                governorate: true,
                phone: true,
                username: true,
                position: true,
                whatsapp: true,
            }
        });

        if (!user) {
            return new NextResponse("User not found", { status: 404 });
        }

        return NextResponse.json(user);
    } catch (error) {
        console.error("GET profile error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
