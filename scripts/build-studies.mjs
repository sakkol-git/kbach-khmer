#!/usr/bin/env node
/**
 * Generate the package's study drawings from `artwork/studies/`.
 *
 * Reads `records.json` and one SVG file per record, converts each file with
 * the same importer the API uses, and writes `src/studies/<id>.ts`,
 * `studies.json` and the package exports. Run it after changing a drawing or
 * a record. The same input always gives the same files.
 *
 * Usage: pnpm build:studies
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import * as library from "../packages/kbach-khmer/dist/index.js";
import { importSvg } from "../packages/svg-import/dist/index.js";
import {
  packageJsonWithStudies,
  studyDefinition,
  studyEntry,
  studySource,
} from "./lib/studies.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artwork = join(root, "artwork", "studies");
const target = join(root, "packages", "kbach-khmer");
const style = await resolveConfig(join(root, "package.json"));
const write = async (path, text, parser) =>
  writeFileSync(join(target, path), await format(text, { ...style, parser }));

const records = JSON.parse(readFileSync(join(artwork, "records.json"), "utf8"));
const studies = records.map((record) => {
  const svg = readFileSync(join(artwork, `${record.id}.svg`));
  const definition = studyDefinition(record, svg, { importSvg, library });
  return { definition, entry: studyEntry(record, svg, definition) };
});

mkdirSync(join(target, "src", "studies"), { recursive: true });
for (const name of readdirSync(join(target, "src", "studies"))) {
  if (name.endsWith(".ts")) rmSync(join(target, "src", "studies", name));
}
for (const { entry, definition } of studies) {
  await write(`src/studies/${entry.id}.ts`, studySource(entry, definition), "typescript");
}
const entries = studies.map(({ entry }) => entry);
await write("studies.json", JSON.stringify({ studiesVersion: 1, studies: entries }), "json");
const current = JSON.parse(readFileSync(join(target, "package.json"), "utf8"));
const packageJson = packageJsonWithStudies(current, entries);
await write("package.json", JSON.stringify(packageJson, null, 2), "json-stringify");
console.log(`${studies.length} studies written.`);
