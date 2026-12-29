#!/usr/bin/env node
/**
 * Verify the real distributable of `kbach-khmer`, independent of the workspace.
 *
 * 1. Build the library and pack it into a tarball (`pnpm pack`).
 * 2. Check the tarball contains exactly the expected files, including one
 *    module for each asset in the release manifest.
 * 3. Install the tarball into a temporary consumer project OUTSIDE the
 *    workspace with npm, so no workspace link or source alias is involved.
 * 4. In a bare Node.js process with browser/network globals made to throw,
 *    import the root, every fixture, study and released asset, render borders
 *    and icons, and check restricted exports. Released assets and studies must
 *    match their recorded checksums, and studies must say they are unreviewed.
 * 5. Type-check a TypeScript consumer against the packed declarations using
 *    `moduleResolution: "nodenext"`.
 *
 * Usage: node scripts/verify-package.mjs [--keep]
 *          [--package-dir <dir>]  verify a copy of the library instead
 *          [--work <dir>]         use this empty folder and keep it
 */
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { canonicalJson } from "./lib/release.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const { values: options } = parseArgs({
  options: {
    keep: { type: "boolean", default: false },
    "package-dir": { type: "string" },
    work: { type: "string" },
  },
});
const pkgDir = resolve(options["package-dir"] ?? join(root, "packages", "kbach-khmer"));
const keep = options.keep || options.work !== undefined;
const { assets: released } = JSON.parse(
  readFileSync(join(pkgDir, "release-manifest.json"), "utf8"),
);
const { studies } = JSON.parse(readFileSync(join(pkgDir, "studies.json"), "utf8"));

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

const work = realpathSync(options.work ?? mkdtempSync(join(tmpdir(), "kbach-khmer-verify-")));
check(
  relative(root, work).startsWith(".."),
  `temporary consumer is outside the workspace (${work})`,
);

try {
  // 1. Build and pack.
  if (options["package-dir"]) {
    // A copy is outside the pnpm workspace, so npm runs the same scripts there.
    run("npm", ["run", "build"], pkgDir);
    run("npm", ["pack", "--pack-destination", work], pkgDir);
  } else {
    run("pnpm", ["--filter", "kbach-khmer", "build"], root, { stdio: "inherit" });
    run("pnpm", ["pack", "--pack-destination", work], pkgDir);
  }
  const tarballs = readdirSync(work).filter((f) => f.endsWith(".tgz"));
  check(tarballs.length === 1, `one tarball produced (${tarballs.join(", ")})`);
  const tarball = join(work, tarballs[0]);

  // 2. Inspect contents.
  const files = run("tar", ["-tzf", tarball], work).split("\n").filter(Boolean).sort();
  console.log(files.map((f) => `    ${f}`).join("\n"));
  const expected = [
    "package/LICENSE",
    "package/README.md",
    ...released.flatMap(({ id }) => [
      `package/dist/assets/${id}.d.ts`,
      `package/dist/assets/${id}.js`,
    ]),
    "package/dist/engine/contract.d.ts",
    "package/dist/engine/drawing.d.ts",
    "package/dist/engine/errors.d.ts",
    "package/dist/engine/format.d.ts",
    "package/dist/engine/geometry.d.ts",
    "package/dist/engine/icon.d.ts",
    "package/dist/engine/options.d.ts",
    "package/dist/engine/render.d.ts",
    "package/dist/engine/svg.d.ts",
    "package/dist/engine/validate.d.ts",
    "package/dist/fixtures/dev-book.d.ts",
    "package/dist/fixtures/dev-book.js",
    "package/dist/fixtures/dev-curved-border.d.ts",
    "package/dist/fixtures/dev-curved-border.js",
    "package/dist/fixtures/dev-doorway.d.ts",
    "package/dist/fixtures/dev-doorway.js",
    "package/dist/fixtures/dev-dotted-border.d.ts",
    "package/dist/fixtures/dev-dotted-border.js",
    "package/dist/fixtures/dev-geometric-border.d.ts",
    "package/dist/fixtures/dev-geometric-border.js",
    "package/dist/fixtures/dev-stepped-border.d.ts",
    "package/dist/fixtures/dev-stepped-border.js",
    "package/dist/fixtures/dev-woven-tile.d.ts",
    "package/dist/fixtures/dev-woven-tile.js",
    "package/dist/index.d.ts",
    "package/dist/index.js",
    ...studies.flatMap(({ id }) => [
      `package/dist/studies/${id}.d.ts`,
      `package/dist/studies/${id}.js`,
    ]),
    "package/package.json",
    "package/release-manifest.json",
    "package/studies.json",
  ].sort();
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
import { createHash } from "node:crypto";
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
const { devCurvedBorder } = await import("kbach-khmer/fixtures/dev-curved-border");
for (const fixture of [devGeometricBorder, devSteppedBorder, devDottedBorder, devCurvedBorder]) {
  assert.equal(lib.validateBorderAsset(fixture), fixture);
  assert.equal(fixture.provenance.kind, "development-fixture");
}
console.log("  ✓ all four border fixture subpaths import and validate");

const { devDoorway } = await import("kbach-khmer/fixtures/dev-doorway");
const { devBook } = await import("kbach-khmer/fixtures/dev-book");
const { devWovenTile } = await import("kbach-khmer/fixtures/dev-woven-tile");
for (const icon of [devDoorway, devBook, devWovenTile]) {
  assert.equal(lib.validateIconAsset(icon), icon);
  assert.equal(icon.provenance.kind, "development-fixture");
  assert.equal(icon.review.status, "not-reviewed");
}
console.log("  ✓ all three icon fixture subpaths import and validate");

${canonicalJson}
const { default: manifest } = await import("kbach-khmer/release-manifest.json", { with: { type: "json" } });
const { default: pkg } = await import("kbach-khmer/package.json", { with: { type: "json" } });
assert.deepEqual(
  Object.keys(pkg.exports).filter((path) => path.startsWith("./assets/")),
  manifest.assets.map(({ id }) => "./assets/" + id),
);
for (const entry of manifest.assets) {
  const { [entry.exportName]: asset, ...rest } = await import(entry.importPath);
  assert.deepEqual(Object.keys(rest), [], entry.id + " exports only " + entry.exportName);
  const isIcon = entry.kind === "icon";
  assert.equal((isIcon ? lib.validateIconAsset : lib.validateBorderAsset)(asset), asset);
  assert.equal(asset.id, entry.id);
  assert.equal(asset.revision, entry.revision);
  assert.equal(asset.provenance.kind, "release-snapshot");
  assert.equal(createHash("sha256").update(canonicalJson(asset)).digest("hex"), entry.definitionSha256);
  assert.ok(isIcon ? lib.renderIcon(asset).svg : lib.renderBorder(asset).cssText);
}
console.log("  ✓ " + manifest.assets.length + " released assets import, match the manifest and render");

const { default: { studies } } = await import("kbach-khmer/studies.json", { with: { type: "json" } });
for (const entry of studies) {
  const { [entry.exportName]: asset, ...rest } = await import(entry.importPath);
  assert.deepEqual(Object.keys(rest), [], entry.id + " exports only " + entry.exportName);
  const isIcon = entry.kind === "icon";
  assert.equal((isIcon ? lib.validateIconAsset : lib.validateBorderAsset)(asset), asset);
  assert.equal(asset.provenance.kind, "development-fixture");
  assert.equal(asset.review.status, "not-reviewed");
  assert.equal(entry.culturalReview, "not-reviewed");
  assert.equal(createHash("sha256").update(canonicalJson(asset)).digest("hex"), entry.definitionSha256);
  assert.ok(isIcon ? lib.renderIcon(asset).svg : lib.renderBorder(asset).cssText);
}
console.log("  ✓ " + studies.length + " studies import, match their records, render and say they are unreviewed");

assert.deepEqual(Object.keys(lib).sort(), [
  "BORDER_SCHEMA_VERSION", "ICON_SCHEMA_VERSION", "KbachKhmerError", "TECHNICAL_LIMITS",
  "exportBorderSvg", "isHexColor", "renderBorder", "renderDrawing", "renderIcon",
  "shapeBounds", "validateBorderAsset", "validateDrawing", "validateIconAsset",
]);
assert.equal("devGeometricBorder" in lib, false);
assert.equal("devDoorway" in lib, false);
console.log("  ✓ root exports the public API only (no fixture)");

const border = lib.renderBorder(devGeometricBorder, { color: "#8B5E34", motifSize: 48 });
assert.equal(border.backgroundSize, "48px 20px");
assert.equal(border.backgroundRepeat, "repeat-x");
assert.match(border.backgroundImage, /^url\\("data:image\\/svg\\+xml,%3Csvg%20xmlns%3D/);
assert.ok(decodeURIComponent(border.backgroundImage).includes('fill="#8b5e34"'));
console.log("  ✓ renderBorder works from the packed package");

const file = lib.exportBorderSvg(devGeometricBorder, { width: 1280, motifSize: 47.3 });
assert.equal(file.tileCount, 28);
assert.ok(file.svg.includes('width="1280" height="16" viewBox="0 0 1280 16"'));
console.log("  ✓ exportBorderSvg works from the packed package");

// The README example.
const { svg } = lib.renderIcon(devDoorway, { size: 24, color: "#8B5E34" });
assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">'));
assert.ok(svg.includes('fill="#8b5e34"'));
assert.equal(lib.renderIcon(devBook, { size: 48, label: "Read" }).svg.includes('role="img" aria-label="Read"'), true);
assert.equal(lib.renderIcon(devWovenTile).fileName, "dev-woven-tile_dev-1_24px.svg");
assert.throws(() => lib.renderIcon(devDoorway, { size: 23.5 }),
  (e) => e instanceof lib.KbachKhmerError && e.code === "INVALID_OPTION" && e.path === "options.size");
console.log("  ✓ renderIcon works from the packed package (README example)");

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
  renderBorder, exportBorderSvg, renderIcon, KbachKhmerError, TECHNICAL_LIMITS,
  type BorderRender, type BorderSvgExport, type HorizontalBorderAsset,
  type IconAsset, type IconRender, type RenderIconOptions,
} from "kbach-khmer";
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";
import { devDoorway } from "kbach-khmer/fixtures/dev-doorway";
${released.map((a, i) => `import { ${a.exportName} as released${i} } from "${a.importPath}";`).join("\n")}

${released.map((a, i) => `export const typed${i}: ${a.kind === "icon" ? "IconAsset" : "HorizontalBorderAsset"} = released${i};`).join("\n")}

const icon: IconAsset = devDoorway;
const iconOptions: RenderIconOptions = { size: 24, color: "#8B5E34" };
const rendered: IconRender = renderIcon(icon, iconOptions);
const iconSvg: string = rendered.svg;
const purpose: "functional" | "decorative" = rendered.purpose;
// @ts-expect-error an icon is not a border
renderBorder(devDoorway);
// @ts-expect-error a border is not an icon
renderIcon(devGeometricBorder);
// @ts-expect-error unknown icon options are rejected by the types
renderIcon(icon, { motifSize: 24 });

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

export { repeat, file, max, err, notAtRoot, iconSvg, purpose };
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
