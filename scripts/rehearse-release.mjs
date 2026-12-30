#!/usr/bin/env node
/**
 * Rehearse a complete package release without touching the real library.
 *
 * 1. Copy the library to a temporary folder and release catalog assets into it.
 * 2. Stop the catalog, then pack and verify that copy (`verify-package.mjs`).
 * 3. In a separate project, check that the installed assets draw exactly what
 *    the website draws from the catalog.
 * 4. Build the plain JavaScript and Vue examples with a released border.
 * 5. Publish a newer revision in the catalog and check that the installed
 *    package does not change, and that the next release needs a new version.
 *
 * By default the catalog is a small local server with synthetic test shapes.
 * With --api, steps 1–4 use a running API instead. Nothing here is released.
 *
 * Usage: node scripts/rehearse-release.mjs [--api <url>] [--keep]
 */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";
import { packageJsonFor } from "./lib/release.mjs";
import {
  serveCatalog,
  testBorder,
  testIcon,
  testLoader,
  testPattern,
} from "./test-data/catalog.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const libraryDir = join(root, "packages", "kbach-khmer");
const { values: options } = parseArgs({
  options: { api: { type: "string" }, keep: { type: "boolean", default: false } },
});

const node = (args, cwd = root) => promisify(execFile)(process.execPath, args, { cwd });
const ok = (message) => console.log(`  ✓ ${message}`);

/** Copy a workspace project, linking its installed dependencies except the library. */
function copyProject(source, target) {
  const skip = new Set(["node_modules", "dist"]);
  cpSync(source, target, { recursive: true, filter: (path) => !skip.has(basename(path)) });
  mkdirSync(join(target, "node_modules"));
  for (const name of readdirSync(join(source, "node_modules"))) {
    if (name === "kbach-khmer" || (name.startsWith(".") && name !== ".bin")) continue;
    const real = realpathSync(join(source, "node_modules", name));
    symlinkSync(real, join(target, "node_modules", name));
  }
}

function releaseInto(dir, api, version) {
  const script = join(root, "scripts", "release-assets.mjs");
  return node([script, "--api", api, "--version", version, "--package-dir", dir]);
}

/** Take out assets of earlier releases, which the test catalog does not have. */
function withoutAssets(dir) {
  const read = (name) => JSON.parse(readFileSync(join(dir, name), "utf8"));
  const manifest = { ...read("release-manifest.json"), assets: [] };
  const { version } = read("package.json");
  const packageJson = { ...packageJsonFor(read("package.json"), manifest), version };
  writeFileSync(join(dir, "release-manifest.json"), JSON.stringify(manifest));
  writeFileSync(join(dir, "package.json"), JSON.stringify(packageJson));
  for (const name of readdirSync(join(dir, "src", "assets"))) {
    if (name.endsWith(".ts")) rmSync(join(dir, "src", "assets", name));
  }
}

/** Every file the release command writes, by path. */
function releaseFiles(dir) {
  const assets = readdirSync(join(dir, "src", "assets")).map((name) => `src/assets/${name}`);
  const paths = ["package.json", "release-manifest.json", ...assets];
  return Object.fromEntries(paths.map((path) => [path, readFileSync(join(dir, path), "utf8")]));
}

/** What an installed package draws, from a process that cannot use the network. */
async function installedOutput(consumer) {
  const { stdout } = await node(["output.mjs"], consumer);
  return JSON.parse(stdout);
}

const work = realpathSync(mkdtempSync(join(tmpdir(), "kbach-khmer-release-")));
let server = null;
try {
  const library = await import(pathToFileURL(join(libraryDir, "dist", "index.js")).href);
  let items = [
    testBorder(),
    testIcon(),
    testLoader(),
    testPattern(),
    testIcon("r1", { id: "test-unreviewed" }),
  ];
  items[4].publication.culturalReview = "not-reviewed";
  if (!options.api) server = await serveCatalog(() => items);
  const api = options.api ?? server.url;

  console.log("Releasing into a copy of the library");
  cpSync(join(root, "tsconfig.base.json"), join(work, "tsconfig.base.json"));
  const dirs = ["packages/kbach-khmer", "packages/second-copy"].map((path) => join(work, path));
  for (const dir of dirs) {
    copyProject(libraryDir, dir);
    cpSync(join(libraryDir, "dist"), join(dir, "dist"), { recursive: true });
    if (!options.api) withoutAssets(dir);
  }
  const [libraryCopy, secondCopy] = dirs;
  const [major, minor] = JSON.parse(releaseFiles(libraryCopy)["package.json"]).version.split(".");
  const version = `${major}.${Number(minor) + 1}.0`;
  const demo = await serveCatalog(() => items, "demo");
  await assert.rejects(releaseInto(libraryCopy, demo.url, version), /demo catalog/);
  await demo.close();
  ok("a demo catalog is refused");
  console.log((await releaseInto(libraryCopy, api, version)).stdout.trimEnd());
  await releaseInto(secondCopy, api, version);
  const files = releaseFiles(libraryCopy);
  assert.deepEqual(releaseFiles(secondCopy), files);
  ok("the same catalog gives identical files");
  const manifest = JSON.parse(files["release-manifest.json"]);
  assert.ok(manifest.assets.length > 0, "the catalog has no culturally approved assets");
  assert.ok(manifest.assets.every(({ id }) => id !== "test-unreviewed"));

  // Read what the website would draw, then stop the catalog for the rest of the release.
  const catalog = {};
  for (const { id, kind } of manifest.assets) {
    const item =
      items.find((candidate) => !options.api && candidate.id === id) ??
      (await (await fetch(new URL(`/api/public/assets/${id}`, api))).json());
    catalog[id] =
      kind === "icon"
        ? library.renderIcon(item.asset, { size: 32, color: "#123456" }).svg
        : kind === "loader"
          ? library.renderLoader(item.asset, { color: "#123456" }).svg
          : kind === "repeating-pattern"
            ? library.exportPatternSvg(item.asset, { width: 360, height: 240, color: "#123456" })
                .svg
            : library.exportBorderSvg(item.asset, { width: 360, color: "#123456" }).svg;
  }
  await server?.close();
  if (server) ok("catalog stopped");

  console.log("Packing and verifying the copy");
  const packed = join(work, "packed");
  mkdirSync(packed);
  const verify = join(root, "scripts", "verify-package.mjs");
  const verified = await node([verify, "--package-dir", libraryCopy, "--work", packed]);
  console.log(
    verified.stdout
      .split("\n")
      .filter((line) => line.startsWith("  ✓"))
      .join("\n"),
  );

  const consumer = join(packed, "consumer");
  writeFileSync(
    join(consumer, "output.mjs"),
    `
globalThis.fetch = () => { throw new Error("the package used the network"); };
const { renderIcon, renderLoader, exportBorderSvg, exportPatternSvg } = await import("kbach-khmer");
const { default: manifest } = await import("kbach-khmer/release-manifest.json", { with: { type: "json" } });
const output = {};
for (const { id, kind, importPath, exportName } of manifest.assets) {
  const asset = (await import(importPath))[exportName];
  output[id] = kind === "icon"
    ? renderIcon(asset, { size: 32, color: "#123456" }).svg
    : kind === "loader"
    ? renderLoader(asset, { color: "#123456" }).svg
    : kind === "repeating-pattern"
    ? exportPatternSvg(asset, { width: 360, height: 240, color: "#123456" }).svg
    : exportBorderSvg(asset, { width: 360, color: "#123456" }).svg;
}
console.log(JSON.stringify(output));
`,
  );
  assert.deepEqual(await installedOutput(consumer), catalog);
  ok("installed assets draw exactly what the website draws");

  const border = manifest.assets.find(({ kind }) => kind === "horizontal-border");
  if (border) {
    for (const [name, file] of [
      ["vanilla", "src/main.js"],
      ["vue", "src/App.vue"],
    ]) {
      const example = join(work, "examples", name);
      copyProject(join(root, "examples", name), example);
      symlinkSync(
        join(consumer, "node_modules", "kbach-khmer"),
        join(example, "node_modules", "kbach-khmer"),
      );
      const source = readFileSync(join(example, file), "utf8");
      const changed = source
        .replaceAll("kbach-khmer/studies/kbach-angkor-border", border.importPath)
        .replaceAll("kbachAngkorBorder", border.exportName);
      assert.notEqual(changed, source);
      writeFileSync(join(example, file), changed);
      await node([join(example, "node_modules", "vite", "bin", "vite.js"), "build"], example);
      const built = readdirSync(join(example, "dist", "assets")).filter((f) => f.endsWith(".js"));
      const code = built.map((f) => readFileSync(join(example, "dist", "assets", f), "utf8"));
      assert.ok(code.join("").includes(`Released from catalog publication ${border.publication}`));
      ok(`the ${name} example builds with ${border.importPath}`);
    }
  }

  if (!options.api) {
    console.log("Publishing a newer revision in the catalog");
    items = [testBorder("r2"), testIcon(), testLoader(), testPattern()];
    server = await serveCatalog(() => items);
    assert.deepEqual(await installedOutput(consumer), catalog);
    ok("the installed package still draws its own revision");
    await assert.rejects(releaseInto(libraryCopy, server.url, version), /must be higher/);
    assert.deepEqual(releaseFiles(libraryCopy), files);
    ok("the same version is refused and changes no files");
    const next = `${major}.${Number(minor) + 2}.0`;
    await releaseInto(libraryCopy, server.url, next);
    const updated = releaseFiles(libraryCopy);
    assert.notEqual(updated["src/assets/test-zigzag.ts"], files["src/assets/test-zigzag.ts"]);
    assert.equal(updated["src/assets/test-gate.ts"], files["src/assets/test-gate.ts"]);
    ok(`version ${next} updates that asset only`);
  }
  console.log("\nRelease rehearsal passed.");
} finally {
  await server?.close();
  if (options.keep) console.log(`Kept ${work}`);
  else rmSync(work, { recursive: true, force: true });
}
