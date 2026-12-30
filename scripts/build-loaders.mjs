#!/usr/bin/env node
/**
 * Generate the package's loading animations from `artwork/loaders/`.
 *
 * Reads `records.json` and one SVG file per record, and writes
 * `src/loaders/<id>.ts`, `loaders.json` and the package exports. Run it after
 * changing a drawing or a record. The same input always gives the same files.
 *
 * Usage: pnpm build:loaders
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import * as library from "../packages/kbach-khmer/dist/index.js";
import { importSvg } from "../packages/svg-import/dist/index.js";
import {
  loaderDefinition,
  loaderEntry,
  loaderSource,
  packageJsonWithLoaders,
} from "./lib/loaders.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artwork = join(root, "artwork", "loaders");
const target = join(root, "packages", "kbach-khmer");
const sources = join(target, "src", "loaders");
const style = await resolveConfig(join(root, "package.json"));
const write = async (path, text, parser) =>
  writeFileSync(join(target, path), await format(text, { ...style, parser }));

const records = JSON.parse(readFileSync(join(artwork, "records.json"), "utf8"));
const loaders = records.map((record) => {
  const svg = readFileSync(join(artwork, `${record.id}.svg`));
  const definition = loaderDefinition(record, svg, { importSvg, library });
  return { definition, entry: loaderEntry(record, svg, definition) };
});

mkdirSync(sources, { recursive: true });
for (const name of readdirSync(sources)) {
  if (name.endsWith(".ts")) rmSync(join(sources, name));
}
for (const { entry, definition } of loaders) {
  await write(`src/loaders/${entry.id}.ts`, loaderSource(entry, definition), "typescript");
}
const entries = loaders.map(({ entry }) => entry);
await write("loaders.json", JSON.stringify({ loadersVersion: 1, loaders: entries }), "json");
const current = JSON.parse(readFileSync(join(target, "package.json"), "utf8"));
const packageJson = packageJsonWithLoaders(current, entries);
await write("package.json", JSON.stringify(packageJson, null, 2), "json-stringify");
console.log(`${loaders.length} loaders written.`);
