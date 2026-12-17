export async function register() {
    if (process.env.NEXT_RUNTIME === "nodejs") {
        await import("./lib/db/prisma-env-init");
        const { syncSqliteSchemaIfNeeded } = await import(
            "./lib/db/instrumentation-sqlite-sync"
        );
        syncSqliteSchemaIfNeeded();
        const { ensureDefaultAdminIfNeeded } = await import(
            "./lib/auth/ensure-default-admin"
        );
        await ensureDefaultAdminIfNeeded();
    }
}
