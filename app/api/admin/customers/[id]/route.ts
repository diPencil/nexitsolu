import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { SAFE_USER_SELECT } from "@/lib/auth/safe-user";
import {
    hasReferences,
    jsonError,
    prismaErrorCode,
    referenceConflict,
    type ReferenceCount,
    type UserRole,
    type UserStatus,
} from "@/lib/shared/admin-api";
import {
    logBusinessActivity,
    sessionUser,
} from "@/lib/activity/log-business-activity";
import { requireAdmin } from "@/lib/shared/require-admin";
import { recordPasswordChanged } from "@/lib/auth/password-changed";
import { emailField, nullableString, optionalEnum, parseBody, z } from "@/lib/shared/validation";

type SessionUser = { id?: string; email?: string | null; role?: string };

function isSelf(sessionUserValue: SessionUser, target: { id: string; email: string }): boolean {
    if (sessionUserValue.id && sessionUserValue.id === target.id) return true;
    // Older tokens may lack an id; the email match is the fallback.
    return Boolean(
        !sessionUserValue.id &&
        sessionUserValue.email &&
        sessionUserValue.email.toLowerCase() === target.email.toLowerCase()
    );
}

/** True when this user is the only ACTIVE admin left. */
async function isLastActiveAdmin(target: { role: string; status: string }): Promise<boolean> {
    if (target.role !== "ADMIN" || target.status !== "ACTIVE") return false;
    const activeAdmins = await prisma.user.count({
        where: { role: "ADMIN", status: "ACTIVE" },
    });
    return activeAdmins <= 1;
}

const updateUserSchema = z.object({
    name: nullableString(200, "Name"),
    username: nullableString(100, "Username"),
    email: emailField.optional(),
    phone: nullableString(60, "Phone"),
    whatsapp: nullableString(60, "WhatsApp"),
    position: nullableString(200, "Position"),
    governorate: nullableString(200, "Governorate"),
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

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        if (!id) return jsonError("Missing id", 400);
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const user = await prisma.user.findUnique({
            where: { id },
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
                // True totals for the detail sections; the relation
                // lists below are capped at the latest 50 rows.
                _count: {
                    select: {
                        favorites: true,
                        wishlist: true,
                        orders: true,
                        invoices: true,
                        subscriptions: true,
                        managedITRequests: true,
                    },
                },
                favorites: {
                    take: 50,
                    select: {
                        product: {
                            select: {
                                id: true,
                                name: true,
                                nameAr: true,
                                image: true,
                                price: true
                            }
                        }
                    }
                },
                wishlist: {
                    take: 50,
                    select: {
                        product: {
                            select: {
                                id: true,
                                name: true,
                                nameAr: true,
                                image: true,
                                price: true
                            }
                        }
                    }
                },
                orders: {
                    take: 50,
                    select: {
                        id: true,
                        total: true,
                        status: true,
                        createdAt: true,
                        orderNumber: true,
                    },
                    orderBy: {
                        createdAt: 'desc'
                    }
                },
                invoices: {
                    take: 50,
                    select: {
                        id: true,
                        invoiceNo: true,
                        amount: true,
                        status: true,
                        createdAt: true,
                        dueDate: true,
                    },
                    orderBy: {
                        createdAt: 'desc'
                    }
                },
                subscriptions: {
                    take: 50,
                    select: {
                        id: true,
                        planName: true,
                        amount: true,
                        status: true,
                        startDate: true,
                        endDate: true,
                    },
                    orderBy: {
                        createdAt: 'desc'
                    }
                },
                managedITRequests: {
                    take: 50,
                    select: {
                        id: true,
                        companyName: true,
                        industry: true,
                        services: true,
                        status: true,
                        createdAt: true,
                    },
                    orderBy: {
                        createdAt: 'desc'
                    }
                }
            }
        });

        if (!user) {
            return jsonError("User not found", 404);
        }

        // Flatten the data for easier consumption
        const flattenedUser = {
            ...user,
            favorites: user.favorites.map(f => f.product),
            wishlist: user.wishlist.map(w => w.product)
        };

        return NextResponse.json(flattenedUser);
    } catch (error) {
        console.error("GET user error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function DELETE(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        if (!id) return jsonError("Missing id", 400);
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;

        const target = await prisma.user.findUnique({
            where: { id },
            select: { id: true, email: true, role: true, status: true },
        });
        if (!target) return jsonError("User not found", 404);

        if (isSelf(session.user as SessionUser, target)) {
            return jsonError("You cannot delete your own account.", 409);
        }
        if (await isLastActiveAdmin(target)) {
            return jsonError(
                "Cannot delete the last active admin. Promote another active admin first.",
                409
            );
        }

        // Phase 0 guard (B-01, C-01): a referenced user is never cascade
        // deleted. The old code wiped orders and invoices first and then
        // failed on the quotation foreign key, destroying history.
        const [
            orders,
            invoices,
            quotations,
            quotationRequests,
            subscriptions,
            conversations,
            managedITRequests,
            reviews,
            reviewMessages,
            favorites,
            wishlist,
            notifications,
            messages,
            activityLogs,
            internalExpenses,
        ] = await Promise.all([
            prisma.order.count({ where: { userId: id } }),
            prisma.invoice.count({ where: { userId: id } }),
            prisma.quotation.count({ where: { userId: id } }),
            prisma.quotationRequest.count({ where: { userId: id } }),
            prisma.subscription.count({ where: { userId: id } }),
            prisma.conversation.count({ where: { userId: id } }),
            prisma.managedITRequest.count({ where: { userId: id } }),
            prisma.review.count({ where: { userId: id } }),
            prisma.reviewMessage.count({ where: { userId: id } }),
            prisma.favorite.count({ where: { userId: id } }),
            prisma.wishlist.count({ where: { userId: id } }),
            prisma.notification.count({ where: { userId: id } }),
            prisma.message.count({
                where: { OR: [{ senderId: id }, { receiverId: id }] },
            }),
            prisma.activityLog.count({ where: { userId: id } }),
            prisma.internalExpense.count({ where: { createdById: id } }),
        ]);

        const refs: ReferenceCount[] = [
            { one: "order", many: "orders", count: orders },
            { one: "invoice", many: "invoices", count: invoices },
            { one: "quotation", many: "quotations", count: quotations },
            { one: "quotation request", many: "quotation requests", count: quotationRequests },
            { one: "subscription", many: "subscriptions", count: subscriptions },
            { one: "support conversation", many: "support conversations", count: conversations },
            { one: "managed IT request", many: "managed IT requests", count: managedITRequests },
            { one: "review", many: "reviews", count: reviews },
            { one: "review message", many: "review messages", count: reviewMessages },
            { one: "favorite", many: "favorites", count: favorites },
            { one: "wishlist item", many: "wishlist items", count: wishlist },
            { one: "notification", many: "notifications", count: notifications },
            { one: "message", many: "messages", count: messages },
            { one: "activity log entry", many: "activity log entries", count: activityLogs },
            { one: "internal expense", many: "internal expenses", count: internalExpenses },
        ];
        if (hasReferences(refs)) {
            return referenceConflict(
                "delete this user",
                refs,
                "Block this user instead (set status to BLOCKED) to keep their history."
            );
        }

        // Unreferenced user: one transaction, plain delete, nothing else
        // to clean. A reference created in the race window fails the
        // foreign key and is reported as a 409, never a partial delete.
        await prisma.$transaction(async (tx) => {
            await tx.user.delete({ where: { id } });
        });

        await logBusinessActivity(sessionUser(session), {
            action: "USER_DELETE",
            summary: `Deleted unreferenced user ${target.email}`,
            resourceType: "User",
            resourceId: id,
            req,
        });

        return new NextResponse("User deleted", { status: 200 });
    } catch (error) {
        const code = prismaErrorCode(error);
        if (code === "P2025") return jsonError("User not found", 404);
        if (code === "P2003") {
            return jsonError(
                "Cannot delete this user because new records now reference it. Block this user instead (set status to BLOCKED).",
                409
            );
        }
        console.error("DELETE user error:", error);
        return jsonError("Internal Server Error", 500);
    }
}

export async function PUT(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        if (!id) return jsonError("Missing id", 400);
        const auth = await requireAdmin();
        if (!auth.ok) return auth.response;
        const session = auth.session;
        // Phase 3: zod schema strips unknown fields (mass
        // assignment). Blank role, status, and password mean no
        // change, which keeps partial updates such as the block
        // toggle working.
        const parsed = await parseBody(req, updateUserSchema);
        if (!parsed.ok) return parsed.response;
        const body = parsed.data;

        const target = await prisma.user.findUnique({
            where: { id },
            select: { id: true, email: true, role: true, status: true },
        });
        if (!target) return jsonError("User not found", 404);

        const role: UserRole | undefined = body.role;
        const status: UserStatus | undefined = body.status;
        const hashedPassword = body.password
            ? await bcrypt.hash(body.password, 10)
            : undefined;
        const email: string | undefined = body.email;
        const optionalField = (
            field: "name" | "username" | "phone" | "whatsapp" | "position" | "governorate"
        ): string | null | undefined => body[field];

        const demoting = role !== undefined && target.role === "ADMIN" && role !== "ADMIN";
        const blocking = status === "BLOCKED" && target.status !== "BLOCKED";

        // Self and last-admin guards (B-01, B-07): editing your own
        // profile stays allowed, demoting or blocking yourself does not.
        if (isSelf(session.user as SessionUser, target)) {
            if (demoting) {
                return jsonError("You cannot demote your own admin account.", 409);
            }
            if (blocking) {
                return jsonError("You cannot block your own account.", 409);
            }
        }
        if ((demoting || blocking) && (await isLastActiveAdmin(target))) {
            return jsonError(
                "Cannot demote or block the last active admin. Promote another active admin first.",
                409
            );
        }

        const user = await prisma.user.update({
            where: { id },
            data: {
                name: optionalField("name"),
                email,
                username: optionalField("username"),
                password: hashedPassword,
                role,
                phone: optionalField("phone"),
                whatsapp: optionalField("whatsapp"),
                position: optionalField("position"),
                governorate: optionalField("governorate"),
                status,
            },
            select: SAFE_USER_SELECT,
        });

        // Phase 3 activity coverage: profile and password changes
        // are audited by field name only, never by value.
        const changedFields = (
            ["name", "username", "email", "phone", "whatsapp", "position", "governorate"] as const
        ).filter((field) => body[field] !== undefined);
        if (hashedPassword) {
            // Item 3 sibling: an admin password reset revokes the
            // target account sessions like a self-service change.
            await recordPasswordChanged({
                userId: id,
                userEmail: target.email,
                userRole: target.role,
                summary: `Admin reset the password for ${target.email}; existing sessions revoked`,
            }).catch((e) =>
                console.error("Password-change marker failed:", e)
            );
        }
        if (changedFields.length > 0 || hashedPassword) {
            await logBusinessActivity(sessionUser(session), {
                action: hashedPassword ? "USER_PASSWORD_CHANGE" : "USER_UPDATE",
                summary: hashedPassword
                    ? `Admin reset the password for ${target.email}`
                    : `Updated user ${target.email} (${changedFields.join(", ")})`,
                resourceType: "User",
                resourceId: id,
                req,
            });
        }
        if (role !== undefined && role !== target.role) {
            await logBusinessActivity(sessionUser(session), {
                action: "USER_ROLE_CHANGE",
                summary: `Changed role of ${target.email} from ${target.role} to ${role}`,
                resourceType: "User",
                resourceId: id,
                req,
            });
        }
        if (status !== undefined && status !== target.status) {
            // Item 4: activating a pending company is its own
            // audited action, distinct from unblocking.
            const activating =
                status === "ACTIVE" &&
                target.status === "PENDING_VERIFICATION";
            await logBusinessActivity(sessionUser(session), {
                action:
                    status === "BLOCKED"
                        ? "USER_BLOCK"
                        : activating
                          ? "USER_ACTIVATE"
                          : "USER_UNBLOCK",
                summary: `${
                    status === "BLOCKED"
                        ? "Blocked"
                        : activating
                          ? "Activated"
                          : "Unblocked"
                } user ${target.email}`,
                resourceType: "User",
                resourceId: id,
                req,
            });
        }

        return NextResponse.json(user);
    } catch (error) {
        const code = prismaErrorCode(error);
        if (code === "P2025") return jsonError("User not found", 404);
        if (code === "P2002") {
            return jsonError("User already exists with this email or username", 409);
        }
        console.error("PUT user error:", error);
        return jsonError("Internal Server Error", 500);
    }
}
