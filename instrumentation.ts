export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs") {
        await import("./lib/db/prisma-env-init");
        // R3 (B2-22): no runtime schema push. The database is
        // MariaDB through the adapter in lib/db/prisma.ts, and
        // schema changes ship only as owner-approved migrations
        // (Phase 4 plan), never as a server-start mutation.
        const { ensureDefaultAdminIfNeeded } = await import(
            "./lib/auth/ensure-default-admin"
        );
        await ensureDefaultAdminIfNeeded();
    }
}
