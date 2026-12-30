import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Released assets come from the manifest that scripts/release-assets.mjs writes.
const manifest = JSON.parse(
  readFileSync(new URL("./release-manifest.json", import.meta.url), "utf8"),
) as { assets: { id: string }[] };

// Unreviewed study drawings that scripts/build-studies.mjs generates.
const { studies, patterns } = JSON.parse(
  readFileSync(new URL("./studies.json", import.meta.url), "utf8"),
) as Record<"studies" | "patterns", { id: string }[]>;

// Unreviewed loading animations that scripts/build-loaders.mjs generates.
const { loaders } = JSON.parse(
  readFileSync(new URL("./loaders.json", import.meta.url), "utf8"),
) as { loaders: { id: string }[] };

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
        ...Object.fromEntries(
          manifest.assets.map(({ id }) => [`assets/${id}`, `src/assets/${id}.ts`]),
        ),
        ...Object.fromEntries(
          [...studies, ...patterns].map(({ id }) => [`studies/${id}`, `src/studies/${id}.ts`]),
        ),
        ...Object.fromEntries(loaders.map(({ id }) => [`loaders/${id}`, `src/loaders/${id}.ts`])),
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
