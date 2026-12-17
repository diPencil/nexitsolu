import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { notifyAdmins } from "@/lib/messaging/notifications";

export async function POST(req: Request) {
    try {
        const session = await getServerSession(authOptions);
        const data = await req.json();

        let userId = (session?.user as any)?.id;

        // If guest submission (no session), find or create a user account
        if (!userId) {
            if (!data.email) {
                return new NextResponse("Email is required for guest submission", { status: 400 });
            }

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

        return NextResponse.json(request);
    } catch (error) {
        console.error(error);
        return new NextResponse("Internal Server Error", { status: 500 });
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
