import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

// The core library's freedom from browser and Node.js globals is enforced by
// packages/kbach-khmer/tsconfig.build.json (lib ES2022 only, no DOM or Node types).
export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/coverage/**", "**/node_modules/**", "document/**", ".idea/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: [
      "packages/kbach-khmer/test/**/*.ts",
      "scripts/**/*.mjs",
      "design/**/*.mjs",
      "*.config.{js,ts}",
      "**/*.config.{js,ts}",
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["examples/**/*.{js,ts}"],
    languageOptions: { globals: globals.browser },
  },
);
