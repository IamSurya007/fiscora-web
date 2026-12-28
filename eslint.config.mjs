import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Pages load data with fetch-in-useEffect (setLoading(true) on mount),
      // which this React Compiler rule flags. Kept as a warning until the
      // planned data-fetching refactor (TanStack Query) replaces that pattern.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Other checkouts of this project, with their own checks.
    ".claude/**",
  ]),
]);

export default eslintConfig;
