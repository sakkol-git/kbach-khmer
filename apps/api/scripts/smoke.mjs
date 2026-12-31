#!/usr/bin/env node
// Repeatable HTTP smoke test for an API on this machine, with synthetic data only.
//
//   node scripts/smoke.mjs                 # full workflow; prints a run id
//   node scripts/smoke.mjs --verify <run>  # after restarting the API: is that run still there?
//
// It needs two signed-in people: see studio-team.mjs for the two variables to set.
//
// BASE_URL defaults to http://localhost:8085. Every record it creates has an
// ID starting with "smoke-" and the run id, so runs never collide and are easy
// to recognize. It never deletes anything. Point it at a disposable database
// if you do not want smoke records in your development data.
//
// The packages must be built (pnpm --filter kbach-khmer build) because the
// published assets are checked with the library's own validator and renderer.

import assert from "node:assert/strict";
import { studioTeam } from "./studio-team.mjs";

const BASE = (process.env.BASE_URL ?? "http://localhost:8085").replace(/\/$/, "");
const library = await import(
  new URL("../../../packages/kbach-khmer/dist/index.js", import.meta.url).href
);

const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <rect x="3" y="3" width="18" height="4" fill="#5A3A1B"/>
  <circle cx="12" cy="15" r="5" fill="#5A3A1B"/>
  <polygon points="3,21 21,21 12,18" fill="#5A3A1B"/>
</svg>`;
const ICON_SVG_V2 = ICON_SVG.replace('r="5"', 'r="4"');
const BORDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 16">
  <rect x="0" y="0" width="48" height="2" fill="#7a2e1f"/>
  <polygon points="0,14 12,4 24,14 36,4 48,14 48,16 0,16" fill="#7a2e1f"/>
</svg>`;
const PATTERN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <polygon points="12,2 22,12 12,22 2,12" fill="#5b4a8a"/>
</svg>`;
const LOADER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 16" data-duration="1600">
  <g id="left" data-step="true" data-motion='[{"type":"trail","from":0.2,"phase":0,"times":1}]'>
    <circle cx="12" cy="8" r="6" fill="#326453"/>
  </g>
  <g id="right" data-step="true" data-motion='[{"type":"trail","from":0.2,"phase":0.5,"times":1}]'>
    <circle cx="36" cy="8" r="6" fill="#326453"/>
  </g>
</svg>`;
const SCRIPT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><script>alert(1)</script><rect width="24" height="24"/></svg>`;

let checks = 0;
let headersFor;
function ok(condition, message) {
  assert.ok(condition, message);
  checks++;
}

async function call(method, path, body, { raw = false } = {}) {
  const init = { method, headers: { ...headersFor(path) } };
  if (body instanceof FormData) init.body = body;
  else if (typeof body === "string") {
    init.body = body;
    init.headers["Content-Type"] = "application/json";
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers["Content-Type"] = "application/json";
  }
  const response = await fetch(BASE + path, init);
  if (raw) return response;
  const text = await response.text();
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    headers: response.headers,
  };
}

function expectStatus(result, status, label) {
  ok(
    result.status === status,
    `${label}: expected ${status}, got ${result.status} ${JSON.stringify(result.body)?.slice(0, 400)}`,
  );
  return result.body;
}

async function upload(svg, name) {
  const form = new FormData();
  form.append("file", new Blob([svg], { type: "image/svg+xml" }), name);
  return call("POST", "/api/sources", form);
}

async function convertedArtwork(svg, name, kind) {
  const uploaded = await upload(svg, name);
  ok([200, 201].includes(uploaded.status), `upload ${name}: ${uploaded.status}`);
  const conversion = expectStatus(
    await call("POST", `/api/sources/${uploaded.body.sha256}/conversions?kind=${kind}`),
    200,
    `convert ${name}`,
  );
  ok(conversion.ok, `${name} converts`);
  return { sha256: uploaded.body.sha256, artwork: conversion.artwork, color: conversion.color };
}

function fieldsFor(kind, artwork, color, overrides = {}) {
  return {
    nameEn: kind === "icon" ? "Smoke gate" : "Smoke band",
    nameKm: "ទ្វារ",
    purpose: kind === "icon" ? "functional" : "",
    summary: "Synthetic smoke-test artwork.",
    culturalClaims: [
      {
        kind: "project-choice",
        statement: "Smoke claim, accepted.",
        source: "Synthetic smoke test data.",
        scope: "This smoke test",
      },
      {
        kind: "advice",
        statement: "Smoke claim, disputed.",
        source: "Synthetic smoke test data.",
        scope: "This smoke test",
      },
    ],
    creator: "Smoke test",
    source: "Original synthetic drawing for the smoke test.",
    reuseTerms: "Not yet decided (synthetic test data).",
    permissionEvidence: "Smoke permission record.",
    color,
    artwork,
    ...overrides,
  };
}

/** Checks a public response with the real JavaScript validator and renderer. */
function checkWithLibrary(entry) {
  const asset = entry.asset;
  if (asset.kind === "icon") {
    library.validateIconAsset(asset);
    const rendered = library.renderIcon(asset, { size: 32 });
    ok(rendered.svg.startsWith("<svg"), "renderIcon returns SVG");
  } else if (asset.kind === "repeating-pattern") {
    library.validatePatternAsset(asset);
    const file = library.exportPatternSvg(asset, { width: 96, height: 48, motifSize: 24 });
    ok(file.columns === 4 && file.rows === 2, "the pattern repeats both ways");
  } else if (asset.kind === "loader") {
    library.validateLoaderAsset(asset);
    const rendered = library.renderLoader(asset);
    ok(rendered.svg.includes("animation"), "renderLoader returns a moving SVG");
    ok(library.renderLoader(asset, { value: 50 }).value === 50, "the loader shows progress");
  } else {
    library.validateBorderAsset(asset);
    const file = library.exportBorderSvg(asset, { width: 240 });
    ok(file.svg.startsWith("<svg") && file.tileCount > 0, "exportBorderSvg returns tiles");
  }
  ok(asset.provenance.kind === "catalog-publication", "provenance is catalog-publication");
  ok(asset.review.status === "not-reviewed", "library review status stays not-reviewed");
  ok(entry.importPath === null, "no package import path");
}

async function publishFlow(id, kind, first, second) {
  let app = expectStatus(
    await call("POST", "/api/applications", { id, kind, fields: { nameEn: "Draft only" } }),
    201,
    `create ${id}`,
  );
  ok(app.currentStatus === "draft" && app.revisions.length === 1, "created as draft r1");

  // Incomplete drafts save; invalid values do not.
  app = expectStatus(
    await call("PUT", `/api/applications/${id}/revisions/1`, {
      expectedVersion: app.version,
      fields: { nameEn: "  Smoke  ", artwork: first.artwork, color: first.color },
    }),
    200,
    "save incomplete draft",
  );
  const invalid = await call("PUT", `/api/applications/${id}/revisions/1`, {
    expectedVersion: app.version,
    fields: { color: "brown" },
  });
  expectStatus(invalid, 422, "invalid color");
  ok(invalid.body.fieldErrors.color, "fieldErrors.color");

  const incomplete = await call("POST", `/api/applications/${id}/revisions/1/submit`, {
    expectedVersion: app.version,
    fields: { nameEn: "Smoke", artwork: first.artwork },
  });
  expectStatus(incomplete, 422, "submit incomplete");
  ok(
    incomplete.body.fieldErrors.creator && incomplete.body.fieldErrors.reuseTerms,
    "missing fields listed",
  );

  app = expectStatus(
    await call("POST", `/api/applications/${id}/revisions/1/submit`, {
      expectedVersion: app.version,
      fields: fieldsFor(kind, first.artwork, first.color),
    }),
    200,
    "submit r1",
  );
  ok(app.currentStatus === "submitted", "r1 submitted");

  const short = await call("POST", `/api/applications/${id}/revisions/1/request-changes`, {
    expectedVersion: app.version,
    reason: "fix",
  });
  expectStatus(short, 422, "short reason");
  const staleVersion = app.version;
  app = expectStatus(
    await call("POST", `/api/applications/${id}/revisions/1/request-changes`, {
      expectedVersion: app.version,
      reason: "Please make the circle smaller.",
    }),
    200,
    "request changes",
  );
  const stale = await call("PUT", `/api/applications/${id}/revisions/1`, {
    expectedVersion: staleVersion,
    fields: fieldsFor(kind, first.artwork, first.color),
  });
  expectStatus(stale, 409, "stale save");
  ok(stale.body.code === "STALE", "STALE code");

  app = expectStatus(
    await call("POST", `/api/applications/${id}/revisions`, {
      expectedVersion: app.version,
      from: 1,
    }),
    201,
    "start r2",
  );
  ok(app.currentRevision === 2 && app.currentStatus === "draft", "r2 draft");
  app = expectStatus(
    await call("POST", `/api/applications/${id}/revisions/2/submit`, {
      expectedVersion: app.version,
      fields: fieldsFor(kind, second.artwork, second.color),
    }),
    200,
    "submit r2",
  );
  app = expectStatus(
    await call("POST", `/api/applications/${id}/revisions/2/approve`, {
      expectedVersion: app.version,
      note: "Shapes and contrast checked.",
    }),
    200,
    "approve r2",
  );
  const blocked = await call("POST", `/api/applications/${id}/revisions/2/publish`, {
    expectedVersion: app.version,
  });
  expectStatus(blocked, 409, "publish without a cultural approval");
  ok(blocked.body.code === "INVALID_STATE", "INVALID_STATE without a cultural approval");
  const decision = {
    expectedVersion: app.version,
    decision: "approved",
    reviewerName: "Smoke test (not a real reviewer)",
    reviewedOn: new Date().toISOString().slice(0, 10),
    evidence: "Synthetic smoke test data.",
    claims: [{ claim: 1, decision: "accepted" }],
  };
  expectStatus(
    await call("POST", `/api/applications/${id}/revisions/2/cultural-review`, decision),
    422,
    "cultural approval with an undecided claim",
  );
  app = expectStatus(
    await call("POST", `/api/applications/${id}/revisions/2/cultural-review`, {
      ...decision,
      claims: [
        ...decision.claims,
        { claim: 2, decision: "disputed", note: "Smoke test: a second source differs." },
      ],
    }),
    200,
    "record cultural approval",
  );
  expectStatus(await call("GET", `/api/public/assets/${id}`), 404, "approved is not public");

  const beforePublish = app.version;
  app = expectStatus(
    await call("POST", `/api/applications/${id}/revisions/2/publish`, {
      expectedVersion: app.version,
    }),
    200,
    "publish r2",
  );
  ok(app.publishedRevision === 2, "published r2");
  const again = await call("POST", `/api/applications/${id}/revisions/2/publish`, {
    expectedVersion: beforePublish,
  });
  expectStatus(again, 409, "repeat publish, old version");
  const againFresh = await call("POST", `/api/applications/${id}/revisions/2/publish`, {
    expectedVersion: app.version,
  });
  expectStatus(againFresh, 409, "repeat publish, fresh version");
  ok(againFresh.body.code === "INVALID_STATE", "INVALID_STATE on repeat");
  const events = expectStatus(await call("GET", `/api/applications/${id}/events`), 200, "events");
  ok(events.filter((e) => e.kind === "published").length === 1, "one published event");

  const entry = expectStatus(await call("GET", `/api/public/assets/${id}`), 200, "public detail");
  ok(entry.revision === "r2" && entry.kind === kind, "public shows r2");
  for (const hidden of ["permissionEvidence", "history", "revisions", "events"]) {
    ok(!(hidden in entry), `public response has no ${hidden}`);
  }
  ok(
    entry.culturalClaims.length === 1 &&
      entry.culturalClaims[0].statement === "Smoke claim, accepted.",
    "only the accepted claim is public",
  );
  ok(!/disputed|second source|Smoke permission/.test(JSON.stringify(entry)), "the rest is private");
  ok(!JSON.stringify(entry).includes("/api/sources"), "no source link in public response");
  ok(!JSON.stringify(entry).includes("Shapes and contrast checked"), "approval note is private");
  checkWithLibrary(entry);
  return app;
}

async function run() {
  const runId = Date.now().toString(36);
  console.log(`API ${BASE}, run ${runId}`);

  expectStatus(await call("GET", "/api/public/assets"), 200, "public list");
  expectStatus(await call("POST", "/api/applications", "{not json"), 400, "malformed JSON");
  expectStatus(
    await call("GET", "/api/applications/smoke-none-" + runId),
    404,
    "unknown application",
  );

  // Sources: server-computed checksum, duplicates, attachment download.
  const svgText = ICON_SVG.replace("<svg ", `<svg data-run="${runId}" `);
  const first = await upload(svgText, "../../gate.svg");
  expectStatus(first, 201, "upload new");
  ok(first.body.fileName === "gate.svg", "path removed from file name");
  const repeat = await upload(svgText, "other.svg");
  expectStatus(repeat, 200, "upload duplicate");
  ok(
    repeat.body.sha256 === first.body.sha256 && repeat.body.created === false,
    "duplicate reuses record",
  );
  const download = await call("GET", `/api/sources/${first.body.sha256}`, undefined, { raw: true });
  ok(download.status === 200, "download");
  ok(download.headers.get("content-disposition").startsWith("attachment"), "attachment");
  ok(download.headers.get("content-type") === "application/octet-stream", "octet-stream");
  ok((await download.text()) === svgText, "exact bytes returned");
  expectStatus(await upload("x".repeat(262145), "big.svg"), 413, "oversized upload");
  const script = await upload(
    SCRIPT_SVG.replace("<svg ", `<svg data-run="${runId}" `),
    "script.svg",
  );
  const unsafe = expectStatus(
    await call("POST", `/api/sources/${script.body.sha256}/conversions?kind=icon`),
    200,
    "convert script",
  );
  ok(!unsafe.ok && unsafe.issues.some((i) => i.code === "SCRIPT"), "script refused");

  const iconV1 = await convertedArtwork(
    ICON_SVG.replace("<svg ", `<svg data-run="${runId}" `),
    "gate-v1.svg",
    "icon",
  );
  const iconV2 = await convertedArtwork(
    ICON_SVG_V2.replace("<svg ", `<svg data-run="${runId}" `),
    "gate-v2.svg",
    "icon",
  );
  const border = await convertedArtwork(
    BORDER_SVG.replace("<svg ", `<svg data-run="${runId}" `),
    "band.svg",
    "horizontal-border",
  );

  const pattern = await convertedArtwork(
    PATTERN_SVG.replace("<svg ", `<svg data-run="${runId}" `),
    "lattice.svg",
    "repeating-pattern",
  );
  const loader = await convertedArtwork(
    LOADER_SVG.replace("<svg ", `<svg data-run="${runId}" `),
    "dots.svg",
    "loader",
  );

  // Tampered geometry is refused against the stored file.
  const tampered = structuredClone(iconV1.artwork);
  tampered.drawing.shapes[0].width = 17;
  const createdTamper = expectStatus(
    await call("POST", "/api/applications", { id: `smoke-tamper-${runId}`, kind: "icon" }),
    201,
    "create tamper",
  );
  const refused = await call("PUT", `/api/applications/smoke-tamper-${runId}/revisions/1`, {
    expectedVersion: createdTamper.version,
    fields: { artwork: tampered },
  });
  expectStatus(refused, 422, "tampered artwork");
  ok(refused.body.fieldErrors.artwork, "fieldErrors.artwork");
  expectStatus(
    await call("GET", `/api/public/assets/smoke-tamper-${runId}`),
    404,
    "draft not public",
  );

  const icon = await publishFlow(`smoke-icon-${runId}`, "icon", iconV1, iconV2);
  await publishFlow(`smoke-border-${runId}`, "horizontal-border", border, border);
  await publishFlow(`smoke-pattern-${runId}`, "repeating-pattern", pattern, pattern);
  await publishFlow(`smoke-loader-${runId}`, "loader", loader, loader);

  // A newer revision in progress leaves the published one visible.
  const r3 = expectStatus(
    await call("POST", `/api/applications/smoke-icon-${runId}/revisions`, {
      expectedVersion: icon.version,
      from: 2,
    }),
    201,
    "start r3 after publication",
  );
  ok(r3.currentRevision === 3 && r3.publishedRevision === 2, "r3 in progress, r2 public");
  const stillPublic = expectStatus(
    await call("GET", `/api/public/assets/smoke-icon-${runId}`),
    200,
    "still public",
  );
  ok(stillPublic.revision === "r2", "public still r2");

  const list = expectStatus(
    await call("GET", `/api/public/assets?q=smoke&size=100`),
    200,
    "public search",
  );
  ok(
    list.items.some((e) => e.id === `smoke-border-${runId}`),
    "border listed",
  );
  const loaders = expectStatus(
    await call("GET", "/api/public/assets?kind=loader&size=100"),
    200,
    "public loaders",
  );
  ok(
    loaders.items.some((e) => e.id === `smoke-loader-${runId}`) &&
      loaders.items.every((e) => e.kind === "loader"),
    "only loaders listed",
  );
  const patterns = expectStatus(
    await call("GET", "/api/public/assets?kind=repeating-pattern&size=100"),
    200,
    "public patterns",
  );
  ok(
    patterns.items.some((e) => e.id === `smoke-pattern-${runId}`) &&
      patterns.items.every((e) => e.kind === "repeating-pattern"),
    "only patterns listed",
  );
  ok(!list.items.some((e) => e.id === `smoke-tamper-${runId}`), "draft not listed");
  expectStatus(await call("GET", "/api/public/assets?size=1000"), 422, "page size bound");
  expectStatus(await call("GET", "/api/applications?status=bogus"), 422, "unknown status filter");
  const review = expectStatus(
    await call("GET", "/api/applications/queues/review"),
    200,
    "review queue",
  );
  ok(Array.isArray(review.items), "review queue page");

  console.log(`OK: ${checks} checks passed. Restart the API, sign in again, and verify with:`);
  console.log(`  node scripts/smoke.mjs --verify ${runId}`);
}

async function verify(runId) {
  console.log(`API ${BASE}, verifying run ${runId}`);
  const icon = expectStatus(
    await call("GET", `/api/applications/smoke-icon-${runId}`),
    200,
    "icon persisted",
  );
  ok(icon.currentRevision === 3 && icon.publishedRevision === 2, "icon revisions persisted");
  ok(icon.revisions[0].status === "changes-requested", "r1 changes-requested");
  ok(icon.revisions[1].status === "published", "r2 published");
  ok(
    icon.history.some((e) => e.kind === "changes-requested" && e.comment),
    "reason persisted",
  );
  for (const id of [`smoke-icon-${runId}`, `smoke-border-${runId}`]) {
    const entry = expectStatus(await call("GET", `/api/public/assets/${id}`), 200, `${id} public`);
    checkWithLibrary(entry);
  }
  const source = icon.revisions[1].fields.artwork.origin.source;
  const download = await call("GET", `/api/sources/${source.sha256}`, undefined, { raw: true });
  ok(download.status === 200, "source bytes persisted");
  console.log(`OK: ${checks} checks passed for run ${runId}.`);
}

const [flag, runId] = process.argv.slice(2);
try {
  headersFor = await studioTeam(BASE);
  if (flag === "--verify") await verify(runId);
  else await run();
} catch (error) {
  console.error(`FAILED after ${checks} checks: ${error.message}`);
  process.exitCode = 1;
}
