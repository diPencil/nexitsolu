import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { PENDING_VERIFICATION_STATUS } from "@/lib/auth/password-reset";
import {
    SESSION_REVOKED_STATUS,
    getPasswordChangedAt,
    hasCorporateRegistration,
} from "@/lib/auth/password-changed";
import {
    RATE_LIMITS,
    clearRateLimit,
    rateLimitExceeded,
    recordRateLimitHit,
} from "@/lib/shared/rate-limit";

// Bcrypt hash of a throwaway random string, used only to spend
// the same comparison time for unknown accounts (B2-26). It is
// not a credential for any account.
const DUMMY_PASSWORD_HASH =
    "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export const authOptions: NextAuthOptions = {
    adapter: PrismaAdapter(prisma),
    providers: [
        CredentialsProvider({
            name: "credentials",
            credentials: {
                identifier: { label: "Email or Username", type: "text" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials, req) {
                const identifier = credentials?.identifier?.trim();
                const password = credentials?.password;

                if (!identifier || !password) {
                    throw new Error("Invalid credentials");
                }

                // Phase 3 (R-12): login rate limiting. Only failed
                // attempts count, keyed by identifier and client
                // address, so a correct login is never blocked by
                // other people's failures and a success clears the
                // budget. The error is deliberately generic in the
                // UI; RATE_LIMITED lets the login page explain.
                const forwarded =
                    req?.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() ||
                    req?.headers?.["x-real-ip"] ||
                    "unknown";
                const loginKey = `login:${forwarded.slice(0, 64)}:${identifier.toLowerCase().slice(0, 200)}`;
                const loginLimit = rateLimitExceeded(
                    loginKey,
                    RATE_LIMITS.loginFailures.limit
                );
                if (!loginLimit.allowed) {
                    throw new Error("RATE_LIMITED");
                }

                // R3 (B2-26): normalize the identifier the same
                // way registration stores it. Emails are stored
                // lowercased, so an email identifier is lowercased
                // here; usernames are also tried lowercased so a
                // case difference alone never locks a customer
                // out on a case-sensitive collation.
                const normalized = identifier.toLowerCase();
                const user = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { email: normalized },
                            { username: identifier },
                            { username: normalized },
                        ],
                    },
                });

                if (!user || !user?.password) {
                    // Dummy comparison so unknown accounts take
                    // the same bcrypt time as known ones; account
                    // existence is not inferable from timing.
                    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
                    recordRateLimitHit(loginKey, RATE_LIMITS.loginFailures.windowMs);
                    throw new Error("Invalid credentials");
                }

                const isPasswordCorrect = await bcrypt.compare(
                    password,
                    user.password
                );

                if (!isPasswordCorrect) {
                    recordRateLimitHit(loginKey, RATE_LIMITS.loginFailures.windowMs);
                    throw new Error("Invalid credentials");
                }
                clearRateLimit(loginKey);

                if ((user as any).status === "BLOCKED") {
                    throw new Error("ACCOUNT_BLOCKED");
                }
                // R0 (B2-03): a guest Managed IT account stays
                // non-loginable until the email owner claims it
                // through the password reset flow.
                if ((user as any).status === PENDING_VERIFICATION_STATUS) {
                    // Item 4: a self-registered company waits for
                    // admin activation, which is a different message
                    // from a guest account waiting to be claimed by
                    // email. The REGISTER_COMPANY marker tells them
                    // apart; the password was already verified above.
                    if (
                        user.role === "COMPANY" &&
                        (await hasCorporateRegistration(user.id))
                    ) {
                        throw new Error("COMPANY_PENDING_ACTIVATION");
                    }
                    throw new Error("ACCOUNT_PENDING_VERIFICATION");
                }

                // Never hand the password hash to NextAuth session plumbing.
                return {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    username: user.username,
                    phone: user.phone,
                    whatsapp: user.whatsapp,
                    position: user.position,
                    governorate: user.governorate,
                    status: user.status,
                } as any;
            },
        }),
    ],
    callbacks: {
        async jwt({ token, user }) {
            // Item 3: password-change revocation, checked on every
            // session resolution. The latest password-changed marker
            // is cached in process for 30 seconds and updated
            // immediately by the process that changed the password,
            // so other sessions are revoked on their next request
            // here and within 30 seconds on another process. Tokens
            // issued before this feature carry no authAt; their iat
            // is the issue time. The session that changed the
            // password was reissued a cookie with authAt equal to
            // the marker, so it is not revoked.
            if (!user && token.id) {
                try {
                    const changedAt = await getPasswordChangedAt(
                        token.id as string
                    );
                    const authAt =
                        typeof (token as any).authAt === "number"
                            ? ((token as any).authAt as number)
                            : typeof token.iat === "number"
                              ? token.iat * 1000
                              : null;
                    if (changedAt && (!authAt || changedAt > authAt)) {
                        token.role = undefined;
                        token.status = SESSION_REVOKED_STATUS;
                        return token;
                    }
                } catch (e) {
                    // Same policy as the refresh below: keep prior
                    // claims, retry on the next request.
                    console.error("[auth] password-change check failed:", e);
                }
            }
            // Refresh role/status/profile from the database at most every
            // 30 seconds so blocking, pending activation, or demotion
            // takes effect promptly
            // instead of at token expiry (risk R-11). One indexed lookup
            // per session check inside the refresh window only.
            const REFRESH_MS = 30 * 1000;
            const lastRefresh = (token as any).refreshedAt as number | undefined;
            if (!user && token.id && (!lastRefresh || Date.now() - lastRefresh > REFRESH_MS)) {
                try {
                    const fresh = await prisma.user.findUnique({
                        where: { id: token.id as string },
                        select: {
                            role: true,
                            status: true,
                            email: true,
                            name: true,
                            username: true,
                            phone: true,
                            whatsapp: true,
                            position: true,
                            governorate: true,
                        },
                    });
                    if (
                        !fresh ||
                        fresh.status === "BLOCKED" ||
                        fresh.status === PENDING_VERIFICATION_STATUS
                    ) {
                        token.role = undefined;
                        // accountRole survives for messaging only; the
                        // session strips id and role while invalid.
                        (token as any).accountRole = fresh?.role;
                        token.status = fresh?.status ?? "BLOCKED";
                    } else {
                        token.role = fresh.role;
                        token.status = fresh.status;
                        token.email = fresh.email;
                        token.name = fresh.name;
                        token.username = fresh.username;
                        token.phone = fresh.phone;
                        token.whatsapp = fresh.whatsapp;
                        token.position = fresh.position;
                        token.governorate = fresh.governorate;
                    }
                    (token as any).refreshedAt = Date.now();
                } catch (e) {
                    // Database error on refresh (B-17): keep the prior
                    // token claims exactly as they are. Nothing is
                    // elevated, refreshedAt stays stale so the next
                    // request retries, and a blocked or demoted user is
                    // caught as soon as the database answers again.
                    console.error("[auth] jwt refresh failed:", e);
                }
            }
            if (user) {
                (token as any).refreshedAt = Date.now();
                // Issue time for the password-change check above.
                // Only sign-in and the change-password cookie reissue
                // set this; a client session update cannot move it.
                (token as any).authAt = Date.now();
                (token as any).accountRole = (user as any).role;
                token.role = (user as any).role;
                token.id = user.id;
                token.email = (user as any).email;
                token.name = user.name;
                token.username = (user as any).username;
                token.phone = (user as any).phone;
                token.whatsapp = (user as any).whatsapp;
                token.position = (user as any).position;
                token.governorate = (user as any).governorate;
                token.status = (user as any).status;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                // A blocked, pending, or password-revoked session
                // keeps only status/accountRole for messaging: id
                // and role are stripped so every route that checks
                // either one fails closed, not only requireUser.
                const invalid =
                    !token.role ||
                    token.status === "BLOCKED" ||
                    token.status === PENDING_VERIFICATION_STATUS ||
                    token.status === SESSION_REVOKED_STATUS;
                (session.user as any).role = invalid ? undefined : token.role;
                (session.user as any).accountRole =
                    (token as any).accountRole ?? token.role;
                (session.user as any).id = invalid ? undefined : token.id;
                (session.user as any).username = token.username;
                (session.user as any).phone = token.phone;
                (session.user as any).whatsapp = token.whatsapp;
                (session.user as any).position = token.position;
                (session.user as any).governorate = token.governorate;
                (session.user as any).status = token.status;
            }
            return session;
        },
    },
    pages: {
        signIn: "/login",
    },
    events: {
        async signIn({ user, isNewUser }) {
            const { recordActivity } = await import("@/lib/activity/activity-log");
            await recordActivity({
                userId: user.id,
                userEmail: user.email ?? null,
                userRole: String((user as { role?: string }).role ?? ""),
                username: (user as { username?: string | null }).username ?? null,
                action: "AUTH_SIGN_IN",
                category: "auth",
                summary: isNewUser
                    ? "Signed in (new user)"
                    : "Signed in",
            });
        },
        async signOut({ token }) {
            const t = token as {
                sub?: string;
                email?: string | null;
                role?: string;
                username?: string | null;
            };
            if (!t?.sub) return;
            const { recordActivity } = await import("@/lib/activity/activity-log");
            await recordActivity({
                userId: t.sub,
                userEmail: t.email ?? null,
                userRole: t.role ? String(t.role) : null,
                username: t.username ?? null,
                action: "AUTH_SIGN_OUT",
                category: "auth",
                summary: "Signed out",
            });
        },
    },
    session: {
        strategy: "jwt",
        // Explicit session lifetime (B-17): 30 days, the previous
        // implicit NextAuth default, now stated in code. updateAge
        // reissues the token at most once a day; role and status are
        // still refreshed from the database every 30 seconds above,
        // so blocking or demotion does not wait for token expiry.
        maxAge: 30 * 24 * 60 * 60,
        updateAge: 24 * 60 * 60,
    },
    jwt: {
        maxAge: 30 * 24 * 60 * 60,
    },
    secret: process.env.NEXTAUTH_SECRET,
};
