import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { notifyAdmins } from "@/lib/messaging/notifications";
import { emailField, nullableString, parseBody, requiredString, z } from "@/lib/shared/validation";
import { RATE_LIMITS, rateLimitGuard } from "@/lib/shared/rate-limit";
import { logBusinessActivity } from "@/lib/activity/log-business-activity";

const stringOrNumber = (label: string) =>
    z
        .union([z.string(), z.number()], { message: `${label} is required` })
        .transform((value, ctx) => {
            const text = String(value).trim();
            if (!text || text.length > 100) {
                ctx.addIssue({ code: "custom", message: `${label} is required` });
                return z.NEVER;
            }
            return text;
        });
const managedItSchema = z.object({
    companyName: requiredString(200, "Company name"),
    industry: nullableString(200, "Industry"),
    services: z
        .union([z.array(z.string().max(200)).max(50), z.string().max(5000)])
        .transform((value) =>
            Array.isArray(value) ? value : value.trim() ? [value.trim()] : []
        )
        .refine((value) => value.length > 0, {
            message: "Select at least one service",
        }),
    model: requiredString(100, "Support model"),
    days: stringOrNumber("Days"),
    hours: stringOrNumber("Hours"),
    contactName: requiredString(200, "Contact name"),
    email: emailField,
    phone: requiredString(60, "Phone"),
});

export async function POST(req: Request) {
    try {
        const limited = rateLimitGuard(
            req,
            "managed-it",
            RATE_LIMITS.publicForm.limit,
            RATE_LIMITS.publicForm.windowMs
        );
        if (limited) return limited;
        const parsed = await parseBody(req, managedItSchema);
        if (!parsed.ok) return parsed.response;
        const data = parsed.data;
        const session = await getServerSession(authOptions);

        let userId = (session?.user as any)?.id;

        // If guest submission (no session), find or create a user account
        if (!userId) {
            // Never attach a guest request to an existing account based on
            // email alone (account pre-hijacking, risk R-10). The owner of
            // the account must log in first.
            const existing = await prisma.user.findUnique({
                where: { email: data.email },
                select: { id: true },
            });
            if (existing) {
                return NextResponse.json(
                    {
                        error:
                            "An account with this email already exists. Please log in first, then submit your request.",
                    },
                    { status: 409 }
                );
            }

            // ManagedITRequest.userId is required and no schema change is in
            // scope, so a company account is created with a strong random
            // password that nobody knows. It cannot be logged into; the
            // team contacts the guest using the submitted details.
            const unknownPassword = randomBytes(32).toString("hex");
            const hashedPassword = await bcrypt.hash(unknownPassword, 10);
            let username = data.companyName;
            const usernameTaken = username
                ? await prisma.user.findUnique({
                      where: { username },
                      select: { id: true },
                  })
                : null;
            if (usernameTaken) {
                username = `${data.companyName}-${randomBytes(3).toString("hex")}`;
            }
            const user = await prisma.user.create({
                data: {
                    email: data.email,
                    password: hashedPassword,
                    name: data.contactName,
                    username,
                    phone: data.phone,
                    role: "COMPANY",
                },
                select: { id: true },
            });
            userId = user.id;
        }
        
        const request = await prisma.managedITRequest.create({
            data: {
                userId: userId,
                companyName: data.companyName,
                industry: data.industry,
                services: JSON.stringify(data.services),
                model: data.model,
                days: data.days,
                hours: data.hours,
                contactName: data.contactName,
                email: data.email,
                phone: data.phone,
            }
        });

        await notifyAdmins(
            "طلب Managed IT", "Managed IT Request",
            `طلب إدارة تقنية جديد من شركة ${data.companyName}`, `New managed IT request from ${data.companyName}`,
            "MANAGED_IT"
        );
        await logBusinessActivity(
            { id: userId, email: data.email, name: data.contactName, role: "COMPANY" },
            {
                action: "MANAGED_IT_CREATE",
                summary: `Managed IT request from ${data.companyName} (${data.email})`,
                resourceType: "ManagedITRequest",
                resourceId: request.id,
                req,
            }
        );

        return NextResponse.json(request);
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const requests = await prisma.managedITRequest.findMany({
            where: {
                userId: (session.user as any).id,
            },
            orderBy: {
                createdAt: "desc"
            }
        });

        return NextResponse.json(requests || []);
    } catch (error) {
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
