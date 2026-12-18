import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { jsonError } from "@/lib/shared/admin-api";
import { requireAdmin } from "@/lib/shared/require-admin";

/** Whole-number query param with a fallback; NaN never reaches Prisma (B-24). */
function parsePageParam(raw: string | null, fallback: number): number {
    if (raw === null || raw.trim() === "") return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.trunc(parsed);
}

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const page = Math.max(0, parsePageParam(searchParams.get("page"), 0));
        const limit = Math.min(
            100,
            Math.max(
                1,
                parsePageParam(
                    searchParams.get("limit") ?? searchParams.get("pageSize"),
                    50
                )
            )
        );
        const category = searchParams.get("category")?.trim() || "";
        const q = (searchParams.get("q") ?? searchParams.get("search") ?? "").trim().slice(0, 100);

        const where: Prisma.ActivityLogWhereInput = {};
        if (category) where.category = category;
        if (q) {
            where.OR = [
                { summary: { contains: q } },
                { path: { contains: q } },
                { userEmail: { contains: q } },
                { username: { contains: q } },
                { action: { contains: q } },
            ];
        }

        const [items, total] = await Promise.all([
            prisma.activityLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: page * limit,
                take: limit,
            }),
            prisma.activityLog.count({ where }),
        ]);

        return NextResponse.json({
            items,
            total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        });
    } catch (error) {
        console.error("GET activity logs error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
