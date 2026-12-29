/**
 * The committed release files agree with each other. `release-assets.mjs`
 * generates them; a failure here means one was edited by hand.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { definitionSha256 } from "./lib/release.mjs";

const library = new URL("../packages/kbach-khmer/", import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, library), "utf8"));
const { assets } = read("release-manifest.json");

test("every manifest entry has one source file and one package export", () => {
  const files = readdirSync(new URL("src/assets/", library));
  assert.deepEqual(
    files.filter((name) => name !== "README.md").sort(),
    assets.map(({ id }) => `${id}.ts`).sort(),
  );
  const exported = Object.keys(read("package.json").exports);
  assert.deepEqual(
    exported.filter((path) => path.startsWith("./assets/")),
    assets.map(({ id }) => `./assets/${id}`),
  );
});

test("the source files hold exactly the definitions the manifest records", async () => {
  for (const entry of assets) {
    // Node.js reads the TypeScript source directly; it contains only types and data.
    const module = await import(new URL(`src/assets/${entry.id}.ts`, library).href);
    const asset = module[entry.exportName];
    assert.equal(asset.revision, entry.revision, entry.id);
    assert.equal(definitionSha256(asset), entry.definitionSha256, entry.id);
  }
});
