import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import { requireUser } from "@/lib/shared/require-user";
import { nullableString, parseBody, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";

/**
 * R2 (B2-13): whatsapp, position, and governorate are validated
 * strings with caps; objects, arrays, and unbounded text are a
 * 400 instead of a Prisma 500 or a bloated row. Only fields the
 * client actually sent are updated, so a partial save can no
 * longer blank the others by omission.
 */
const profileUpdateSchema = z.object({
    whatsapp: nullableString(60, "WhatsApp"),
    position: nullableString(200, "Position"),
    governorate: nullableString(200, "Governorate"),
});

export async function POST(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;

        const limited = rateLimitGuard(
            req,
            "profile-update",
            RATE_LIMITS.profileUpdate.limit,
            RATE_LIMITS.profileUpdate.windowMs,
            auth.user.id
        );
        if (limited) return limited;

        const parsed = await parseBody(req, profileUpdateSchema);
        if (!parsed.ok) return parsed.response;

        const data: {
            whatsapp?: string | null;
            position?: string | null;
            governorate?: string | null;
        } = {};
        if (parsed.data.whatsapp !== undefined) data.whatsapp = parsed.data.whatsapp;
        if (parsed.data.position !== undefined) data.position = parsed.data.position;
        if (parsed.data.governorate !== undefined) {
            data.governorate = parsed.data.governorate;
        }

        const updatedUser = await prisma.user.update({
            where: { id: auth.user.id },
            data,
            select: SAFE_USER_SELECT,
        });

        return NextResponse.json(updatedUser);
    } catch (error) {
        console.error(error);
        return NextResponse.json(
            { error: "Internal Server Error" },
            { status: 500 }
        );
    }
}
