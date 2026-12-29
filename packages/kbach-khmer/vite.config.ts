import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Released assets come from the manifest that scripts/release-assets.mjs writes.
const manifest = JSON.parse(
  readFileSync(new URL("./release-manifest.json", import.meta.url), "utf8"),
) as { assets: { id: string }[] };

// Unreviewed study drawings that scripts/build-studies.mjs generates.
const { studies } = JSON.parse(
  readFileSync(new URL("./studies.json", import.meta.url), "utf8"),
) as { studies: { id: string }[] };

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
        "fixtures/dev-stepped-border": "src/fixtures/dev-stepped-border.ts",
        "fixtures/dev-dotted-border": "src/fixtures/dev-dotted-border.ts",
        "fixtures/dev-curved-border": "src/fixtures/dev-curved-border.ts",
        "fixtures/dev-doorway": "src/fixtures/dev-doorway.ts",
        "fixtures/dev-book": "src/fixtures/dev-book.ts",
        "fixtures/dev-woven-tile": "src/fixtures/dev-woven-tile.ts",
        ...Object.fromEntries(
          manifest.assets.map(({ id }) => [`assets/${id}`, `src/assets/${id}.ts`]),
        ),
        ...Object.fromEntries(studies.map(({ id }) => [`studies/${id}`, `src/studies/${id}.ts`])),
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
