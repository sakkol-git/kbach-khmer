/**
 * The committed loader files agree with their drawings and records.
 * `build-loaders.mjs` generates them; run it again if this fails.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import * as library from "../packages/kbach-khmer/dist/index.js";
import { importSvg } from "../packages/svg-import/dist/index.js";
import { loaderDefinition, loaderEntry, packageJsonWithLoaders } from "./lib/loaders.mjs";
import { packageJsonWithStudies } from "./lib/studies.mjs";

const artwork = new URL("../artwork/loaders/", import.meta.url);
const target = new URL("../packages/kbach-khmer/", import.meta.url);
const read = (path, base) => JSON.parse(readFileSync(new URL(path, base), "utf8"));
const records = read("records.json", artwork);
const { loaders } = read("loaders.json", target);
const { studies } = read("studies.json", target);
// In the order of the exports. `studies` leaves out the patterns.
const studyRecords = read("../studies/records.json", artwork);

test("every record has one drawing, one source file and one package export", () => {
  const ids = records.map(({ id }) => id).sort();
  const names = (path, base, ending) =>
    readdirSync(new URL(path, base))
      .filter((name) => name.endsWith(ending))
      .map((name) => name.slice(0, -ending.length))
      .sort();
  assert.deepEqual(names("./", artwork, ".svg"), ids);
  assert.deepEqual(names("src/loaders/", target, ".ts"), ids);
  const exported = Object.keys(read("package.json", target).exports)
    .filter((path) => path.startsWith("./loaders/"))
    .map((path) => path.slice("./loaders/".length));
  assert.deepEqual(exported.sort(), ids);
});

test("the package holds exactly what the drawings and records give", async () => {
  for (const [index, record] of records.entries()) {
    const svg = readFileSync(new URL(`${record.id}.svg`, artwork));
    const definition = loaderDefinition(record, svg, { importSvg, library });
    const entry = loaderEntry(record, svg, definition);
    assert.deepEqual(loaders[index], entry);
    const module = await import(new URL(`src/loaders/${record.id}.ts`, target).href);
    assert.deepEqual(module[entry.exportName], definition);
  }
});

test("every loader has a complete record and says that nobody reviewed it", () => {
  const known = new Set(studies.map(({ id }) => id));
  for (const loader of loaders) {
    const required = ["nameEn", "summary", "creator", "source", "reuseTerms"];
    for (const field of [...required, "permissionEvidence", "minimumSize"]) {
      assert.ok(loader[field], `${loader.id}: ${field}`);
    }
    assert.ok(loader.nameKm || loader.openQuestions.length > 0, `${loader.id}: Khmer name`);
    assert.ok(loader.basedOn.length > 0, `${loader.id}: based on`);
    for (const id of loader.basedOn) assert.ok(known.has(id), `${loader.id}: no study ${id}`);
    assert.ok(loader.culturalClaims.length > 0, `${loader.id}: claims`);
    assert.equal(loader.culturalReview, "not-reviewed");
    assert.match(loader.summary, /not reviewed/);
  }
});

test("a file that cannot move as its record says is refused", () => {
  const [record] = records;
  const file = (inside, duration) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" data-duration="${duration}">${inside}</svg>`;
  const build = (svg) => () => loaderDefinition(record, svg, { importSvg, library });
  const moving = `<g id="a" data-motion='[{"type":"turn","center":[4,4],"turns":1}]'><rect width="4" height="4"/></g>`;
  const { default: duration } = record.duration;
  assert.doesNotThrow(build(file(moving, duration)));
  assert.throws(build(file(moving, duration + 1)), /different durations/);
  assert.throws(build(file(`${moving}<rect width="1" height="1"/>`, duration)), /not in a group/);
});

test("the package exports keep one order, whichever build runs last", () => {
  const current = read("package.json", target);
  assert.deepEqual(
    Object.keys(packageJsonWithLoaders(current, loaders).exports),
    Object.keys(current.exports),
  );
  assert.deepEqual(
    Object.keys(packageJsonWithStudies(current, studyRecords).exports),
    Object.keys(current.exports),
  );
});
