import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import {
    jsonError,
    parseUserRole,
    parseUserStatus,
    prismaErrorCode,
} from "@/lib/shared/admin-api";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { emailField, optionalEnum, optionalString, parseBody, z } from "@/lib/shared/validation";

const createUserSchema = z.object({
    name: optionalString(200, "Name"),
    username: optionalString(100, "Username"),
    email: emailField,
    phone: optionalString(60, "Phone"),
    whatsapp: optionalString(60, "WhatsApp"),
    position: optionalString(200, "Position"),
    governorate: optionalString(200, "Governorate"),
    role: optionalEnum(["ADMIN", "CUSTOMER", "COMPANY"] as const, "Role"),
    status: optionalEnum(["ACTIVE", "BLOCKED", "PENDING_VERIFICATION"] as const, "Status"),
    password: z
        .union([z.string().max(200), z.null(), z.undefined()])
        .transform((value) =>
            value === undefined || value === null || value === ""
                ? undefined
                : value
        )
        .refine((value) => value === undefined || value.length >= 8, {
            message: "Password must be at least 8 characters",
        }),
});

export async function GET(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const { searchParams } = new URL(req.url);
        const roleParam = searchParams.get("role");
        const id = searchParams.get("id");

        if (id) {
            const customer = await prisma.user.findUnique({
                where: { id },
                select: {
                    ...SAFE_USER_SELECT,
                    orders: {
                        take: 50,
                        include: {
                            items: {
                                include: { product: true }
                            }
                        },
                        orderBy: { createdAt: 'desc' }
                    },
                    favorites: true,
                    wishlist: true,
                    invoices: {
                        take: 50,
                        orderBy: { createdAt: 'desc' }
                    },
                    subscriptions: {
                        take: 50,
                        orderBy: { createdAt: 'desc' }
                    },
                    managedITRequests: {
                        take: 50,
                        orderBy: { createdAt: 'desc' }
                    }
                }
            });
            if (!customer) {
                return jsonError("User not found", 404);
            }
            return NextResponse.json(customer);
        }

        // An invalid role filter is a client error, not a Prisma 500 (B-08).
        let role: "ADMIN" | "CUSTOMER" | "COMPANY" | undefined;
        if (roleParam) {
            const parsedRole = parseUserRole(roleParam);
            if (!parsedRole) {
                return jsonError("Invalid role filter. Use ADMIN, CUSTOMER, or COMPANY.", 400);
            }
            role = parsedRole;
        }
        const statusParam = searchParams.get("status");
        let status: "ACTIVE" | "BLOCKED" | "PENDING_VERIFICATION" | undefined;
        if (statusParam) {
            const parsedStatus = parseUserStatus(statusParam);
            if (!parsedStatus) {
                return jsonError("Invalid status filter. Use ACTIVE, BLOCKED, or PENDING_VERIFICATION.", 400);
            }
            status = parsedStatus;
        }
        // Phase 3 (B-08 closed): server pagination and search.
        // Without ?page the legacy bounded array shape is kept for
        // pickers; with ?page the envelope carries the real total.
        const pagination = parsePagination(searchParams);
        if (!pagination.ok) return pagination.response;
        const { search } = pagination.params;
        const where = {
            ...(role ? { role } : {}),
            ...(status ? { status } : {}),
            ...(search
                ? {
                      OR: [
                          { name: { contains: search } },
                          { email: { contains: search } },
                          { username: { contains: search } },
                          { phone: { contains: search } },
                      ],
                  }
                : {}),
        };

        const [customers, total] = await Promise.all([
            prisma.user.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: pagination.params.skip,
            take: pagination.params.take,
            select: {
                id: true,
                name: true,
                username: true,
                email: true,
                role: true,
                phone: true,
                whatsapp: true,
                position: true,
                governorate: true,
                createdAt: true,
                status: true,
                _count: {
                    select: {
                        orders: true,
                        favorites: true,
                        wishlist: true,
                        invoices: true,
                        subscriptions: true,
                        managedITRequests: true
                    }
                }
            }
            }),
            prisma.user.count({ where }),
        ]);
        return listResponse(customers, total, pagination.params);
    } catch (error) {
        console.error("GET customers error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function POST(req: Request) {
    try {
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        // Phase 3: zod schema, unknown fields stripped so nothing
        // outside this allowlist can reach Prisma (mass assignment).
        const parsed = await parseBody(req, createUserSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;
        const email = body.email;
        const username = body.username ?? null;
        const role = body.role ?? "CUSTOMER";
        const status = body.status ?? "ACTIVE";
        // Blank password on create keeps the generated temporary
        // password returned once below; a provided password needs
        // at least 8 characters (enforced by the schema).
        const providedPassword = body.password ?? null;

        // Check if user exists, only on values that were actually given.
        const existing = await prisma.user.findFirst({
            where: {
                OR: [
                    { email },
                    ...(username ? [{ username }] : []),
                ],
            },
            select: { id: true },
        });
        if (existing) {
            return jsonError("User already exists with this email or username", 409);
        }

        const temporaryPassword = providedPassword ? null : randomBytes(18).toString("base64url");
        const hashedPassword = await bcrypt.hash(providedPassword || temporaryPassword!, 10);

        const user = await prisma.user.create({
            data: {
                name: body.name ?? null,
                email,
                username,
                password: hashedPassword,
                role,
                phone: body.phone ?? null,
                whatsapp: body.whatsapp ?? null,
                position: body.position ?? null,
                governorate: body.governorate ?? null,
                status,
            },
            select: SAFE_USER_SELECT,
        });

        await logBusinessActivity(sessionUser(session), {
            action: "USER_CREATE",
            summary: `Created user ${user.email} with role ${user.role}`,
            resourceType: "User",
            resourceId: user.id,
            req,
        });

        // A generated temporary password is returned exactly once to the
        // authenticated admin; it is never stored in plain text.
        return NextResponse.json(
            temporaryPassword ? { ...user, temporaryPassword } : user
        );
    } catch (error) {
        if (prismaErrorCode(error) === "P2002") {
            return jsonError("User already exists with this email or username", 409);
        }
        console.error("POST customer error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
