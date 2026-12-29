/** The release rules, against the built library. Run by `pnpm test`. */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as library from "../../packages/kbach-khmer/dist/index.js";
import { testBorder, testIcon } from "../test-data/catalog.mjs";
import {
  ReleaseError,
  assetSource,
  canonicalJson,
  definitionSha256,
  exportNameFor,
  packageJsonFor,
  planRelease,
} from "./release.mjs";

const EMPTY = {
  manifestVersion: 1,
  package: "kbach-khmer",
  packageVersion: "0.0.0",
  assets: [],
};

function plan(items, { manifest = EMPTY, version = "0.1.0", ...options } = {}) {
  const currentVersion = manifest.packageVersion;
  return planRelease({ manifest, currentVersion, items, version, library, ...options });
}

const refused = (run, pattern) =>
  assert.throws(run, (error) => error instanceof ReleaseError && pattern.test(error.message));

/** A copy of `item` with nested values replaced, e.g. `{ "publication.record": "x" }`. */
function change(item, values) {
  const copy = structuredClone(item);
  for (const [path, value] of Object.entries(values)) {
    const keys = path.split(".");
    const last = keys.pop();
    keys.reduce((object, key) => object[key], copy)[last] = value;
  }
  return copy;
}

test("releases an icon and a border with approved release provenance", () => {
  const { manifest, definitions, changes } = plan([testBorder(), testIcon()]);
  assert.deepEqual(changes, ["add test-zigzag r1", "add test-gate r1"]);
  assert.equal(manifest.packageVersion, "0.1.0");
  assert.deepEqual(
    manifest.assets.map((a) => [a.id, a.importPath, a.exportName, a.since]),
    [
      ["test-gate", "kbach-khmer/assets/test-gate", "testGate", "0.1.0"],
      ["test-zigzag", "kbach-khmer/assets/test-zigzag", "testZigzag", "0.1.0"],
    ],
  );
  const icon = library.validateIconAsset(definitions.get("test-gate"));
  assert.equal(icon.review.status, "approved");
  assert.equal(icon.provenance.kind, "release-snapshot");
  assert.equal(icon.provenance.releaseManifest, "kbach-khmer@0.1.0");
  assert.equal(manifest.assets[0].definitionSha256, definitionSha256(icon));
});

test("releases curves and cut-outs exactly as published", () => {
  const contours = [
    {
      start: [4, 12],
      segments: [
        ["C", 8, 4, 16, 4, 20, 12],
        ["C", 16, 20, 8, 20, 4, 12],
      ],
      hole: false,
    },
    {
      start: [10, 10],
      segments: [
        ["L", 14, 10],
        ["L", 12, 14],
      ],
      hole: true,
    },
  ];
  const curved = change(testIcon(), { "asset.shapes": [{ type: "outline", contours }] });
  const { manifest, definitions } = plan([curved]);
  const definition = definitions.get("test-gate");
  assert.deepEqual(definition.shapes, [{ type: "outline", contours }]);
  assert.equal(
    library.renderIcon(library.validateIconAsset(definition)).svg,
    library.renderIcon(library.validateIconAsset(curved.asset)).svg,
  );
  // Another key order is the same drawing, so it has the same checksum.
  const reordered = JSON.parse(canonicalJson(curved));
  assert.equal(
    plan([reordered]).manifest.assets[0].definitionSha256,
    manifest.assets[0].definitionSha256,
  );
});

test("the same input gives the same output, in any order", () => {
  const reordered = JSON.parse(canonicalJson(testIcon()));
  const [a, b] = [plan([testBorder(), testIcon()]), plan([reordered, testBorder()])];
  assert.equal(JSON.stringify(a.manifest), JSON.stringify(b.manifest));
  for (const entry of a.manifest.assets) {
    assert.equal(
      assetSource(entry, a.definitions.get(entry.id)),
      assetSource(entry, b.definitions.get(entry.id)),
    );
  }
});

test("refuses anything without a cultural approval, whatever the filter returned", () => {
  refused(() => plan([testIcon("r1", {}), testBorder("r1", { approved: false })]), /no recorded/);
  refused(() => plan([change(testIcon(), { "publication.culturallyReviewedOn": null })]), /date/);
  refused(() => plan([change(testIcon(), { publication: undefined })]), /no recorded/);
});

test("refuses details that do not match, and definitions the library refuses", () => {
  const other = "0".repeat(64);
  for (const values of [
    { revision: "r2" },
    { "asset.id": "other" },
    { "publication.record": "test-gate/r2" },
    { "publication.sourceSha256": other },
  ]) {
    refused(() => plan([change(testIcon(), values)]), /do not match/);
  }
  refused(() => plan([change(testIcon(), { "asset.grid": 4 })]), /library refused/);
  refused(() => plan([change(testIcon(), { "asset.id": "../evil", id: "../evil" })]), /refused/);
  refused(() => plan([change(testIcon(), { kind: "font" })]), /cannot contain/);
  refused(() => plan([change(testIcon(), { creator: " " })]), /no creator/);
  refused(() => plan([testIcon("r1", { id: "dev-gate" })].map(asFixtureId)), /reserved/);
  refused(() => plan([testIcon(), testIcon()]), /twice/);
});

function asFixtureId(item) {
  const record = "dev-gate/r1";
  return change(item, {
    "asset.id": "dev-gate",
    "asset.provenance.publication": record,
    "publication.record": record,
  });
}

test("a newer revision needs a higher version, and unchanged assets stay as they were", () => {
  const { manifest } = plan([testBorder(), testIcon()]);
  const items = [testBorder("r2"), testIcon()];
  refused(() => plan(items, { manifest, version: "0.1.0" }), /must be higher/);
  refused(() => plan(items, { manifest, version: "0.0.9" }), /must be higher/);
  refused(() => plan(items, { manifest, version: "next" }), /not a version/);

  const next = plan(items, { manifest, version: "0.10.0" });
  assert.deepEqual(next.changes, ["update test-zigzag r1 → r2"]);
  assert.deepEqual([...next.definitions.keys()], ["test-zigzag"]);
  assert.deepEqual(next.manifest.assets[0], manifest.assets[0]);
  assert.equal(next.manifest.assets[1].since, "0.10.0");
  refused(() => plan([testBorder(), testIcon()], { ...next, version: "0.11.0" }), /shows r1/);
});

test("with nothing new, the manifest does not change", () => {
  const { manifest } = plan([testIcon()]);
  const again = plan([testIcon()], { manifest, version: "0.2.0" });
  assert.deepEqual(again.changes, []);
  assert.equal(again.manifest, manifest);
});

test("a released revision can never change", () => {
  const { manifest } = plan([testIcon()]);
  const moved = change(testIcon(), { "asset.shapes": [{ type: "circle", cx: 12, cy: 12, r: 3 }] });
  refused(() => plan([moved], { manifest, version: "0.2.0" }), /different content/);
});

test("an asset leaves the package only when named", () => {
  const { manifest } = plan([testBorder(), testIcon()]);
  refused(() => plan([testIcon()], { manifest, version: "0.2.0" }), /--remove test-zigzag/);
  const next = plan([testIcon()], { manifest, version: "0.2.0", remove: ["test-zigzag"] });
  assert.deepEqual(
    next.manifest.assets.map((a) => a.id),
    ["test-gate"],
  );
  assert.deepEqual(next.removed, ["test-zigzag"]);
  refused(() => plan([testIcon()], { remove: ["unknown"] }), /not in the package/);
});

test("--only takes the named assets and keeps the others as released", () => {
  const { manifest } = plan([testBorder(), testIcon()]);
  const items = [testBorder("r2"), testIcon("r2")];
  const next = plan(items, { manifest, version: "0.2.0", only: ["test-gate"] });
  assert.deepEqual(
    next.manifest.assets.map((a) => `${a.id}/${a.revision}`),
    ["test-gate/r2", "test-zigzag/r1"],
  );
  refused(() => plan(items, { only: ["unknown"] }), /not a published/);
});

test("undecided reuse terms are reported", () => {
  assert.deepEqual(plan([testIcon()]).warnings, []);
  const { warnings } = plan([testIcon("r1", { reuseTerms: "Not decided" })]);
  assert.match(warnings[0], /undecided reuse terms/);
});

test("submitted text cannot become code", () => {
  const text = '*/ process.exit(1); /* `${x}` "';
  const item = change(testIcon("r1", { nameEn: text, creator: text }), { "asset.label": text });
  const { manifest, definitions } = plan([item]);
  const source = assetSource(manifest.assets[0], definitions.get("test-gate"));
  const [comment, code] = source.split("import type");
  assert.ok(!comment.includes("process.exit"));
  assert.ok(code.includes(JSON.stringify(text)));
});

test("export names are valid identifiers", () => {
  assert.equal(exportNameFor("gate-icon-2"), "gateIcon2");
  assert.equal(exportNameFor("new"), "assetNew");
  assert.equal(exportNameFor("3-peaks"), "asset3Peaks");
});

test("package exports follow the manifest", () => {
  const before = {
    version: "0.0.0",
    exports: { ".": "x", "./assets/old": "x", "./release-manifest.json": "m" },
  };
  const after = packageJsonFor(before, plan([testIcon()]).manifest);
  assert.equal(after.version, "0.1.0");
  assert.deepEqual(Object.keys(after.exports), [
    ".",
    "./assets/test-gate",
    "./release-manifest.json",
  ]);
});
