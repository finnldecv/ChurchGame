import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import prettier from "eslint-config-prettier";
import globals from "globals";

export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/coverage/**", "**/node_modules/**", "apps/server/src/generated/**"],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSEnumDeclaration",
          message: "Use a const object with `as const` or a string literal union instead of enum.",
        },
      ],
      // Named exports only (code-standards.md). Core rule, because eslint-plugin-import
      // does not support ESLint 10 yet.
      "no-restricted-exports": ["error", { restrictedNamedExports: ["default"] }],
    },
  },
  {
    files: ["**/vite.config.ts", "**/tsup.config.ts", "vitest.config.ts", "eslint.config.js"],
    rules: { "no-restricted-exports": "off" },
  },
  {
    files: ["apps/client/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": "error",
    },
  },
  {
    files: ["apps/server/**/*.ts", "**/*.config.{ts,js}"],
    languageOptions: { globals: globals.node },
  },
  prettier,
);
