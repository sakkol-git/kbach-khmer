import js from "@eslint/js";
import nextPlugin from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// The core library's freedom from browser and Node.js globals is enforced by
// packages/kbach-khmer/tsconfig.build.json (lib ES2022 only, no DOM or Node types).
export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/coverage/**",
      "**/node_modules/**",
      "**/.next/**",
      "**/next-env.d.ts",
      "document/**",
      ".idea/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: [
      "packages/kbach-khmer/test/**/*.ts",
      "packages/svg-import/test/**/*.ts",
      "scripts/**/*.mjs",
      "design/**/*.mjs",
      "apps/api/node/**/*.mjs",
      "apps/api/scripts/**/*.mjs",
      "apps/api/src/test/node/**/*.mjs",
      "*.config.{js,ts}",
      "**/*.config.{js,ts}",
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["examples/**/*.{js,ts}"],
    languageOptions: { globals: globals.browser },
  },
  // Website (Next.js). eslint-config-next is not used because it does not yet
  // support ESLint 10; the Next.js and React Hooks plugins are wired directly.
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    ...reactHooks.configs.flat["recommended-latest"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    plugins: { "@next/next": nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
    },
    settings: { next: { rootDir: "apps/web/" } },
  },
);
