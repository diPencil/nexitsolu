import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { PENDING_VERIFICATION_STATUS } from "@/lib/auth/password-reset";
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
            // Refresh role/status/profile from the database at most every
            // 5 minutes so blocking or demotion takes effect promptly
            // instead of at token expiry (risk R-11). One indexed lookup
            // per session check inside the refresh window only.
            const REFRESH_MS = 5 * 60 * 1000;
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
                (session.user as any).role = token.role;
                (session.user as any).id = token.id;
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
        // still refreshed from the database every 5 minutes above,
        // so blocking or demotion does not wait for token expiry.
        maxAge: 30 * 24 * 60 * 60,
        updateAge: 24 * 60 * 60,
    },
    jwt: {
        maxAge: 30 * 24 * 60 * 60,
    },
    secret: process.env.NEXTAUTH_SECRET,
};
