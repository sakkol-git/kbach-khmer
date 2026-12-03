import { defineConfig } from "vitest/config";

// Library mode builds JavaScript only. Type declarations are emitted separately
// by `tsc -p tsconfig.build.json` (see the package `build` script).
export default defineConfig({
  build: {
    target: "es2022",
    outDir: "dist",
    emptyOutDir: true,
    minify: false,
    sourcemap: false,
    lib: {
      entry: {
        index: "src/index.ts",
        "fixtures/dev-geometric-border": "src/fixtures/dev-geometric-border.ts",
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
