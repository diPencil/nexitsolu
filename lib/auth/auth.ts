import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";

export const authOptions: NextAuthOptions = {
    adapter: PrismaAdapter(prisma),
    providers: [
        CredentialsProvider({
            name: "credentials",
            credentials: {
                identifier: { label: "Email or Username", type: "text" },
                password: { label: "Password", type: "password" },
            },
            async authorize(credentials) {
                const identifier = credentials?.identifier?.trim();
                const password = credentials?.password;

                if (!identifier || !password) {
                    throw new Error("Invalid credentials");
                }

                // Try to find user by email or username
                const user = await prisma.user.findFirst({
                    where: {
                        OR: [
                            { email: identifier },
                            { username: identifier }
                        ]
                    },
                });

                if (!user || !user?.password) {
                    console.warn("[auth] user not found for identifier:", identifier);
                    throw new Error("Invalid credentials");
                }

                const isPasswordCorrect = await bcrypt.compare(
                    password,
                    user.password
                );

                if (!isPasswordCorrect) {
                    console.warn("[auth] password mismatch for:", identifier);
                    throw new Error("Invalid credentials");
                }

                if ((user as any).status === "BLOCKED") {
                    throw new Error("ACCOUNT_BLOCKED");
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
                    if (!fresh || fresh.status === "BLOCKED") {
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
    },
    secret: process.env.NEXTAUTH_SECRET,
};
