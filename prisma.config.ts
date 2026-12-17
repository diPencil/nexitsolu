import { defineConfig } from "prisma/config";

const url = process.env["DATABASE_URL"]?.trim();
if (!url) {
    throw new Error(
        "DATABASE_URL environment variable is required. No fallback connection string is allowed (risk R-06)."
    );
}

export default defineConfig({
    schema: "prisma/schema.prisma",
    datasource: {
        url,
    },
});
