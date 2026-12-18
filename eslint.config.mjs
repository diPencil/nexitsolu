import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
    baseDirectory: __dirname,
});

// R2 (B2-21): lint can actually run. Before this there was no
// eslint dependency and no config, so `npm run lint` failed
// before checking anything. Vendored skills, build output, and
// generated code are out of scope.
const eslintConfig = [
    ...compat.extends("next/core-web-vitals", "next/typescript"),
    {
        ignores: [
            ".next/**",
            ".agents/**",
            "node_modules/**",
            "generated/**",
            "out/**",
            "next-env.d.ts",
        ],
    },
];

export default eslintConfig;
