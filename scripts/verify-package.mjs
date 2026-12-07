#!/usr/bin/env node
/**
 * Verify the real distributable of `kbach-khmer`, independent of the workspace.
 *
 * 1. Build the library and pack it into a tarball (`pnpm pack`).
 * 2. Check the tarball contains exactly the expected files.
 * 3. Install the tarball into a temporary consumer project OUTSIDE the
 *    workspace with npm, so no workspace link or source alias is involved.
 * 4. In a bare Node.js process with browser/network globals made to throw,
 *    import the root and fixture subpath, render, and check restricted exports.
 * 5. Type-check a TypeScript consumer against the packed declarations using
 *    `moduleResolution: "nodenext"`.
 *
 * Usage: node scripts/verify-package.mjs [--keep]
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = join(root, "packages", "kbach-khmer");
const keep = process.argv.includes("--keep");

function run(cmd, args, cwd, options = {}) {
  console.log(`$ ${cmd} ${args.join(" ")}  (in ${cwd})`);
  return execFileSync(cmd, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    ...options,
  });
}

function check(condition, message) {
  if (!condition) throw new Error(`Package verification failed: ${message}`);
  console.log(`  ✓ ${message}`);
}

const work = realpathSync(mkdtempSync(join(tmpdir(), "kbach-khmer-verify-")));
check(
  relative(root, work).startsWith(".."),
  `temporary consumer is outside the workspace (${work})`,
);

try {
  // 1. Build and pack.
  run("pnpm", ["--filter", "kbach-khmer", "build"], root, { stdio: "inherit" });
  run("pnpm", ["pack", "--pack-destination", work], pkgDir);
  const tarballs = readdirSync(work).filter((f) => f.endsWith(".tgz"));
  check(tarballs.length === 1, `one tarball produced (${tarballs.join(", ")})`);
  const tarball = join(work, tarballs[0]);

  // 2. Inspect contents.
  const files = run("tar", ["-tzf", tarball], work).split("\n").filter(Boolean).sort();
  console.log(files.map((f) => `    ${f}`).join("\n"));
  const expected = [
    "package/README.md",
    "package/dist/engine/contract.d.ts",
    "package/dist/engine/errors.d.ts",
    "package/dist/engine/format.d.ts",
    "package/dist/engine/render.d.ts",
    "package/dist/engine/svg.d.ts",
    "package/dist/engine/validate.d.ts",
    "package/dist/fixtures/dev-dotted-border.d.ts",
    "package/dist/fixtures/dev-dotted-border.js",
    "package/dist/fixtures/dev-geometric-border.d.ts",
    "package/dist/fixtures/dev-geometric-border.js",
    "package/dist/fixtures/dev-stepped-border.d.ts",
    "package/dist/fixtures/dev-stepped-border.js",
    "package/dist/index.d.ts",
    "package/dist/index.js",
    "package/package.json",
  ];
  check(
    JSON.stringify(files) === JSON.stringify(expected),
    "tarball contains exactly the expected files (no src, tests or config)",
  );

  // 3. Isolated consumer installed from the tarball.
  const consumer = join(work, "consumer");
  run("mkdir", ["-p", consumer], work);
  writeFileSync(
    join(consumer, "package.json"),
    JSON.stringify({ name: "kbach-khmer-consumer", private: true, type: "module" }, null, 2),
  );
  run(
    "npm",
    ["install", tarball, "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock"],
    consumer,
  );

  // 4. Runtime smoke test in a bare Node.js process.
  writeFileSync(
    join(consumer, "smoke.mjs"),
    `
import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Any access to browser or network globals fails the run.
for (const name of ["window", "document", "navigator", "location", "self", "fetch", "XMLHttpRequest", "localStorage"]) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get() { throw new Error("library accessed global " + name); },
  });
}

const rootPath = realpathSync(fileURLToPath(import.meta.resolve("kbach-khmer")));
assert.ok(rootPath.startsWith(${JSON.stringify(consumer)}), "root resolves inside the consumer: " + rootPath);
console.log("  ✓ kbach-khmer resolves to " + rootPath);

const lib = await import("kbach-khmer");
const { devGeometricBorder } = await import("kbach-khmer/fixtures/dev-geometric-border");
const { devSteppedBorder } = await import("kbach-khmer/fixtures/dev-stepped-border");
const { devDottedBorder } = await import("kbach-khmer/fixtures/dev-dotted-border");
for (const fixture of [devGeometricBorder, devSteppedBorder, devDottedBorder]) {
  assert.equal(lib.validateBorderAsset(fixture), fixture);
  assert.equal(fixture.provenance.kind, "development-fixture");
}
console.log("  ✓ all three fixture subpaths import and validate");

assert.deepEqual(Object.keys(lib).sort(), [
  "BORDER_SCHEMA_VERSION", "KbachKhmerError", "TECHNICAL_LIMITS",
  "exportBorderSvg", "isHexColor", "renderBorder", "validateBorderAsset",
]);
assert.equal("devGeometricBorder" in lib, false);
console.log("  ✓ root exports the public API only (no fixture)");

const border = lib.renderBorder(devGeometricBorder, { color: "#8B5E34", motifSize: 48 });
assert.equal(border.backgroundSize, "48px 16px");
assert.equal(border.backgroundRepeat, "repeat-x");
assert.match(border.backgroundImage, /^url\\("data:image\\/svg\\+xml,%3Csvg%20xmlns%3D/);
assert.ok(decodeURIComponent(border.backgroundImage).includes('fill="#8b5e34"'));
console.log("  ✓ renderBorder works from the packed package");

const file = lib.exportBorderSvg(devGeometricBorder, { width: 1280, motifSize: 47.3 });
assert.equal(file.tileCount, 28);
assert.ok(file.svg.includes('width="1280" height="16" viewBox="0 0 1280 16"'));
console.log("  ✓ exportBorderSvg works from the packed package");

assert.throws(() => lib.renderBorder(devGeometricBorder, { color: "red" }),
  (e) => e instanceof lib.KbachKhmerError && e.code === "INVALID_OPTION");
console.log("  ✓ errors are KbachKhmerError instances");

for (const deep of ["kbach-khmer/dist/engine/render.js", "kbach-khmer/src/index.ts", "kbach-khmer/dist/index.js"]) {
  await assert.rejects(import(deep), (e) => e.code === "ERR_PACKAGE_PATH_NOT_EXPORTED", deep);
}
console.log("  ✓ internal paths are not importable (exports map is enforced)");
`,
  );
  console.log(run("node", ["smoke.mjs"], consumer));

  // 5. Type-check a TypeScript consumer against the packed declarations.
  writeFileSync(
    join(consumer, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2022",
          module: "NodeNext",
          moduleResolution: "NodeNext",
          strict: true,
          noEmit: true,
          types: [],
          skipLibCheck: false,
        },
        include: ["consumer.ts"],
      },
      null,
      2,
    ),
  );
  writeFileSync(
    join(consumer, "consumer.ts"),
    `
import {
  renderBorder, exportBorderSvg, KbachKhmerError, TECHNICAL_LIMITS,
  type BorderRender, type BorderSvgExport, type HorizontalBorderAsset,
} from "kbach-khmer";
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";

const asset: HorizontalBorderAsset = devGeometricBorder;
const css: BorderRender = renderBorder(asset, { color: "#000000", motifSize: 20 });
const repeat: "repeat-x" = css.backgroundRepeat;
const file: BorderSvgExport = exportBorderSvg(asset, { width: 100 });
const max: number = TECHNICAL_LIMITS.maxExportDimension;
const err: KbachKhmerError | null = null;

// @ts-expect-error unknown options are rejected by the types
renderBorder(asset, { colour: "#000000" });
// @ts-expect-error width is required for export
exportBorderSvg(asset, {});
// @ts-expect-error the fixture is not exported from the package root
import { devGeometricBorder as notAtRoot } from "kbach-khmer";

export { repeat, file, max, err, notAtRoot };
`,
  );
  run(join(root, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json"], consumer, {
    stdio: "inherit",
  });
  check(true, "TypeScript consumer type-checks against packed declarations (nodenext)");

  console.log("\nPackage verification passed.");
} finally {
  if (keep) console.log(`Kept ${work}`);
  else rmSync(work, { recursive: true, force: true });
}
