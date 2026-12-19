import "./prisma-env-init";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient | undefined };

/**
 * The schema columns use utf8mb4_unicode_ci. Production checkout
 * failed on 2026-12-19 with MySQL error 1267, "Illegal mix of
 * collations (utf8mb4_unicode_ci,IMPLICIT) and
 * (utf8mb4_bin,NONE) for operation 'like'", because the hosting
 * connection defaulted to utf8mb4_bin while the columns are
 * unicode_ci, so every Prisma contains or startsWith LIKE was a
 * landmine. Pin the connection collation to the column collation
 * in code, so a hosting default can never reintroduce it. The
 * critical marker and numbering queries additionally compare as
 * BINARY (see lib/shared/marker-search.ts and numbering.ts), so
 * they stay correct even if this pin is ever ignored.
 */
function databaseUrlWithPinnedCollation(raw: string): string {
    try {
        const url = new URL(raw);
        url.searchParams.set("collation", "utf8mb4_unicode_ci");
        return url.toString();
    } catch {
        return raw;
    }
}

export function getPrismaClient(): PrismaClient {
    if (globalForPrisma.prisma) {
        return globalForPrisma.prisma;
    }

    const client = new PrismaClient({
        adapter: new PrismaMariaDb(
            databaseUrlWithPinnedCollation(process.env.DATABASE_URL as string)
        ),
        log: ["error", "warn"],
    });

    globalForPrisma.prisma = client;
    return client;
}

export const prisma = new Proxy({} as PrismaClient, {
    get(_target, prop) {
        const client = getPrismaClient();
        return (client as any)[prop];
    },
});
