import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireUser } from "@/lib/shared/require-user";
import { listResponse, parsePagination } from "@/lib/shared/pagination";

export async function GET(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;
        const userId = auth.user.id;

        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        const where = { userId };
        const [conversations, total] = await Promise.all([
            prisma.conversation.findMany({
            where,
            include: {
                messages: {
                    orderBy: { createdAt: "desc" },
                    take: 1
                }
            },
            orderBy: { createdAt: "desc" },
            skip: pagination.params.skip,
            take: pagination.params.take,
            }),
            prisma.conversation.count({ where }),
        ]);
        return listResponse(conversations, total, pagination.params);
    } catch (error) {
        console.error("Fetch user conversations error:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
