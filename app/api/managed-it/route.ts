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
import { requireUser, sessionUserId } from "@/lib/shared/require-user";
import {
    ACCOUNT_CLAIM_TTL_MS,
    PENDING_VERIFICATION_STATUS,
    createPasswordResetToken,
    passwordResetLink,
} from "@/lib/auth/password-reset";
import { hasCorporateRegistration } from "@/lib/auth/password-changed";
import { sendMail } from "@/lib/messaging/mail";
import { prismaErrorCode } from "@/lib/shared/admin-api";
import { listResponse, parsePagination } from "@/lib/shared/pagination";
import { escapeHtml } from "@/lib/shared/document-totals";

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
        // R0 (B2-09): a session without an id claim fails closed
        // instead of silently becoming a guest submission.
        if (session?.user && !sessionUserId(session)) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        let userId = sessionUserId(session);
        let pendingClaimUser: { id: string; password: string } | null = null;

        const requestData = {
            companyName: data.companyName,
            industry: data.industry,
            services: JSON.stringify(data.services),
            model: data.model,
            days: data.days,
            hours: data.hours,
            contactName: data.contactName,
            email: data.email,
            phone: data.phone,
        };

        let request;
        if (userId) {
            request = await prisma.managedITRequest.create({
                data: { userId, ...requestData },
            });
        } else {
            // Guest submission. Never attach a guest request to an
            // existing account based on email alone (account
            // pre-hijacking, risk R-10). The owner must log in, or,
            // for a still-unclaimed guest account, claim it through
            // the emailed reset link first.
            const existing = await prisma.user.findUnique({
                where: { email: data.email },
                select: { id: true, status: true },
            });
            if (existing) {
                const pending =
                    existing.status === PENDING_VERIFICATION_STATUS;
                // Item 4: a self-registered company pending admin
                // activation is not claimed through Forgot password.
                if (pending && (await hasCorporateRegistration(existing.id))) {
                    return NextResponse.json(
                        {
                            error: "This company account is pending activation by the NexIT team. You will be able to sign in and submit your request once it is activated.",
                            errorAr: "حساب هذه الشركة بانتظار التفعيل من فريق NexIT. ستتمكن من تسجيل الدخول وتقديم طلبك بعد تفعيله.",
                            code: "COMPANY_PENDING_ACTIVATION",
                        },
                        { status: 409 }
                    );
                }
                return NextResponse.json(
                    {
                        error: pending
                            ? "A request with this email is waiting for verification. Use Forgot password on the login page to claim the account, then log in and submit again."
                            : "An account with this email already exists. Please log in first, then submit your request.",
                        errorAr: pending
                            ? "يوجد طلب بهذا البريد بانتظار التحقق. استخدم نسيت كلمة المرور في صفحة تسجيل الدخول لتفعيل الحساب، ثم سجل دخولك وقدم الطلب مرة أخرى."
                            : "يوجد حساب بهذا البريد بالفعل. سجل دخولك أولاً ثم قدم طلبك.",
                        code: pending
                            ? "ACCOUNT_PENDING_CLAIM"
                            : "ACCOUNT_EXISTS",
                    },
                    { status: 409 }
                );
            }

            // R0 (B2-03): ManagedITRequest.userId is required and no
            // schema change is in scope, so a company account is
            // created in a non-loginable PENDING_VERIFICATION state
            // with a random unknown password. It does not block the
            // email owner: they claim it through the emailed link
            // (or Forgot password), which sets a real password and
            // activates it. User and request commit in one
            // transaction, so a failed request leaves no orphan
            // account behind. A username collision retries with a
            // fresh suffix instead of surfacing as a 500.
            const unknownPassword = randomBytes(32).toString("hex");
            const hashedPassword = await bcrypt.hash(unknownPassword, 10);
            let created: { userId: string; request: Awaited<ReturnType<typeof prisma.managedITRequest.create>> } | null = null;
            for (let attempt = 0; attempt < 5 && !created; attempt++) {
                const username =
                    attempt === 0
                        ? data.companyName
                        : `${data.companyName}-${randomBytes(3).toString("hex")}`;
                try {
                    created = await prisma.$transaction(async (tx) => {
                        const user = await tx.user.create({
                            data: {
                                email: data.email,
                                password: hashedPassword,
                                name: data.contactName,
                                username,
                                phone: data.phone,
                                role: "COMPANY",
                                status: PENDING_VERIFICATION_STATUS,
                            },
                            select: { id: true, password: true },
                        });
                        const reqRow = await tx.managedITRequest.create({
                            data: { userId: user.id, ...requestData },
                        });
                        return { userId: user.id, request: reqRow, user };
                    }).then((result) => {
                        pendingClaimUser = result.user;
                        return { userId: result.userId, request: result.request };
                    });
                } catch (error) {
                    if (prismaErrorCode(error) !== "P2002") throw error;
                    // Email raced us: another account now owns it.
                    const raced = await prisma.user.findUnique({
                        where: { email: data.email },
                        select: { id: true },
                    });
                    if (raced) {
                        return NextResponse.json(
                            {
                                error: "An account with this email already exists. Please log in first, then submit your request.",
                                code: "ACCOUNT_EXISTS",
                            },
                            { status: 409 }
                        );
                    }
                    // Otherwise it was the username; loop retries
                    // with a fresh suffix.
                }
            }
            if (!created) {
                return NextResponse.json(
                    { error: "Could not submit your request. Please try again." },
                    { status: 500 }
                );
            }
            userId = created.userId;
            request = created.request;

            // Claim mail, best effort: the lead is saved either
            // way, and Forgot password is always a second path to
            // the same claim. Reserved .invalid addresses skip SMTP.
            if (pendingClaimUser && !data.email.endsWith(".invalid")) {
                const token = createPasswordResetToken(
                    pendingClaimUser,
                    ACCOUNT_CLAIM_TTL_MS
                );
                if (token) {
                    const link = passwordResetLink(token);
                    const result = await sendMail(
                        data.email,
                        "Verify your NexIT account - NexIT Solutions",
                        `<div style="font-family: sans-serif; padding: 20px; color: #333;"><h2 style="color: #0066FF;">NexIT Solutions</h2><p>We received your Managed IT request for ${escapeHtml(data.companyName)}. To activate your account and follow your request, set a password:</p><p><a href="${link}" style="color: #0066FF; font-weight: bold;">Activate my account</a></p><p>This link expires in 7 days and works once only. If you did not submit this request, ignore this email.</p></div>`
                    );
                    if (!result.success) {
                        console.error("Managed IT claim email failed to send.");
                    }
                }
            }
        }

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

        return NextResponse.json({
            ...request,
            accountPendingVerification: Boolean(pendingClaimUser),
        });
    } catch (error) {
        console.error(error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function GET(req: Request) {
    try {
        const auth = await requireUser();
        if (!auth.ok) return auth.response;

        const pagination = parsePagination(new URL(req.url).searchParams);
        if (!pagination.ok) return pagination.response;
        const where = { userId: auth.user.id };
        const [requests, total] = await Promise.all([
            prisma.managedITRequest.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: pagination.params.skip,
                take: pagination.params.take,
            }),
            prisma.managedITRequest.count({ where }),
        ]);
        return listResponse(requests || [], total, pagination.params);
    } catch (error) {
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
