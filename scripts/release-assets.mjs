#!/usr/bin/env node
/**
 * Prepare a package release from the public catalog.
 *
 * Reads the published, culturally approved assets from the API's public
 * endpoints and writes them into the library: one file per asset in
 * `src/assets/`, the package exports and version, and `release-manifest.json`.
 * Review the result in a pull request. This script never commits, and never
 * contacts npm.
 *
 * Usage: pnpm release:assets --api <url> --version <x.y.z>
 *          [--only <id,id>]     take only these assets; the rest stay as released
 *          [--remove <id,id>]   leave these released assets out from now on
 *          [--dry-run]          show the changes without writing them
 *          [--package-dir <dir>] library folder (default packages/kbach-khmer)
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { format, resolveConfig } from "prettier";
import { ReleaseError, assetSource, packageJsonFor, planRelease } from "./lib/release.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Anyone with a demo's access code can record a cultural approval there, so
 * nothing from a demo may enter the package.
 */
async function refuseDemo(api) {
  const url = new URL("/api/studio/session", api);
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  }).catch(() => {
    throw new ReleaseError(`The catalog at ${url.origin} could not be reached.`);
  });
  if (!response.ok) throw new ReleaseError(`The catalog answered HTTP ${response.status}.`);
  const session = await response.json().catch(() => null);
  if (session?.mode === "demo") {
    throw new ReleaseError("This is a demo catalog. Its reviews are test records.");
  }
}

/** Every culturally approved asset, from all pages of the public list. */
async function readCatalog(api) {
  await refuseDemo(api);
  const items = [];
  for (let page = 0; ; page += 1) {
    const url = new URL("/api/public/assets", api);
    url.search = new URLSearchParams({ culturalReview: "approved", page, size: 100 }).toString();
    let response;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw new ReleaseError(`The catalog at ${url.origin} could not be reached.`);
    }
    if (!response.ok) throw new ReleaseError(`The catalog answered HTTP ${response.status}.`);
    const body = await response.json().catch(() => null);
    if (!Array.isArray(body?.items)) throw new ReleaseError("The catalog's answer is not a list.");
    items.push(...body.items);
    if (page + 1 < body.totalPages) continue;
    if (items.length !== body.totalItems) {
      throw new ReleaseError("The catalog changed while it was being read. Run the command again.");
    }
    return items;
  }
}

const list = (value) => value?.split(",").filter(Boolean);

async function main() {
  const { values } = parseArgs({
    // pnpm passes its own "--" through.
    args: process.argv.slice(2).filter((arg) => arg !== "--"),
    options: {
      api: { type: "string" },
      version: { type: "string" },
      only: { type: "string" },
      remove: { type: "string" },
      "dry-run": { type: "boolean", default: false },
      "package-dir": { type: "string", default: join(root, "packages", "kbach-khmer") },
    },
  });
  if (!values.api || !values.version) {
    throw new ReleaseError("Give the catalog address and version: --api <url> --version <x.y.z>");
  }
  if (!URL.canParse(values.api)) throw new ReleaseError(`"${values.api}" is not a web address.`);

  const dir = resolve(values["package-dir"]);
  const built = join(dir, "dist", "index.js");
  if (!existsSync(built)) throw new ReleaseError("Build the library first: pnpm build:packages");
  const library = await import(pathToFileURL(built).href);
  const readJson = (name) => JSON.parse(readFileSync(join(dir, name), "utf8"));

  const current = readJson("package.json");
  const plan = planRelease({
    manifest: readJson("release-manifest.json"),
    currentVersion: current.version,
    items: await readCatalog(values.api),
    version: values.version,
    only: list(values.only) ?? null,
    remove: list(values.remove) ?? [],
    library,
  });
  for (const warning of plan.warnings) console.warn(`Warning: ${warning}`);
  if (plan.changes.length === 0) {
    console.log(`Nothing to release: version ${current.version} already has these assets.`);
    return;
  }
  console.log(`Version ${plan.manifest.packageVersion}:`);
  for (const change of plan.changes) console.log(`  ${change}`);
  if (values["dry-run"]) {
    console.log("Dry run: nothing was written.");
    return;
  }

  // Format everything before writing anything, so a failure leaves no partial release.
  const style = await resolveConfig(join(root, "package.json"));
  const files = new Map();
  for (const [id, definition] of plan.definitions) {
    const entry = plan.manifest.assets.find((asset) => asset.id === id);
    const source = await format(assetSource(entry, definition), { ...style, parser: "typescript" });
    files.set(join(dir, "src", "assets", `${id}.ts`), source);
  }
  const json = (value, parser) => format(JSON.stringify(value, null, 2), { ...style, parser });
  const packageJson = packageJsonFor(current, plan.manifest);
  files.set(join(dir, "package.json"), await json(packageJson, "json-stringify"));
  files.set(join(dir, "release-manifest.json"), await json(plan.manifest, "json"));

  mkdirSync(join(dir, "src", "assets"), { recursive: true });
  for (const [path, content] of files) writeFileSync(path, content);
  for (const id of plan.removed) rmSync(join(dir, "src", "assets", `${id}.ts`), { force: true });
  console.log("Files written. Run pnpm check, then review them in a pull request.");
}

try {
  await main();
} catch (error) {
  if (!(error instanceof ReleaseError) && !String(error?.code).startsWith("ERR_PARSE_ARGS")) {
    throw error;
  }
  console.error(`Not released: ${error.message}`);
  process.exitCode = 1;
}
