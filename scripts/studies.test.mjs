/**
 * The committed study files agree with their drawings and records.
 * `build-studies.mjs` generates them; run it again if this fails.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import * as library from "../packages/kbach-khmer/dist/index.js";
import { importSvg } from "../packages/svg-import/dist/index.js";
import { studiesFile, studyDefinition, studyEntry } from "./lib/studies.mjs";

const artwork = new URL("../artwork/studies/", import.meta.url);
const target = new URL("../packages/kbach-khmer/", import.meta.url);
const read = (path, base) => JSON.parse(readFileSync(new URL(path, base), "utf8"));
const records = read("records.json", artwork);
const published = read("studies.json", target);
const studies = [...published.studies, ...published.patterns];

test("every record has one drawing, one source file and one package export", () => {
  const ids = records.map(({ id }) => id).sort();
  const names = (path, base, ending) =>
    readdirSync(new URL(path, base))
      .filter((name) => name.endsWith(ending))
      .map((name) => name.slice(0, -ending.length))
      .sort();
  assert.deepEqual(names("./", artwork, ".svg"), ids);
  assert.deepEqual(names("src/studies/", target, ".ts"), ids);
  const exported = Object.keys(read("package.json", target).exports)
    .filter((path) => path.startsWith("./studies/"))
    .map((path) => path.slice("./studies/".length));
  assert.deepEqual(exported.sort(), ids);
});

test("the package holds exactly what the drawings and records give", async () => {
  const entries = [];
  for (const record of records) {
    const svg = readFileSync(new URL(`${record.id}.svg`, artwork));
    const definition = studyDefinition(record, svg, { importSvg, library });
    const entry = studyEntry(record, svg, definition);
    entries.push(entry);
    const module = await import(new URL(`src/studies/${record.id}.ts`, target).href);
    assert.deepEqual(module[entry.exportName], definition);
  }
  assert.deepEqual(published, studiesFile(entries));
});

test("patterns are listed apart from the borders and icons", () => {
  const kinds = (list) => [...new Set(list.map(({ kind }) => kind))].sort();
  assert.deepEqual(kinds(published.studies), ["horizontal-border", "icon"]);
  assert.deepEqual(kinds(published.patterns), ["repeating-pattern"]);
});

test("every study has a complete record and says that nobody reviewed it", () => {
  for (const study of studies) {
    const required = ["nameEn", "family", "summary", "creator", "source", "reuseTerms"];
    for (const field of [...required, "permissionEvidence", "minimumSize"]) {
      assert.ok(study[field], `${study.id}: ${field}`);
    }
    assert.ok(study.nameKm || study.openQuestions.length > 0, `${study.id}: Khmer name`);
    assert.ok(study.culturalClaims.length > 0, `${study.id}: claims`);
    for (const claim of study.culturalClaims) {
      assert.ok(claim.kind && claim.statement && claim.source && claim.scope, study.id);
    }
    assert.equal(study.culturalReview, "not-reviewed");
    assert.match(study.summary, /not reviewed/);
  }
});
