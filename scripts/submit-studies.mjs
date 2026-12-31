#!/usr/bin/env node
/**
 * Send the drawings in `artwork/studies/`, or with `--loaders` the loading
 * animations in `artwork/loaders/`, through the whole Studio workflow: submit,
 * review, cultural review and publish.
 *
 * No person looks at the drawings. Every review it records says that it is
 * simulated, and the script only works with an API on this machine. Never run it
 * against a database with real artwork. It needs two signed-in test members: see
 * `apps/api/scripts/studio-team.mjs`.
 *
 * Usage: pnpm submit:studies [--loaders] [--api <url>] [--only a,b]
 *
 * Drawings the server already has are left alone.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { studioTeam } from "../apps/api/scripts/studio-team.mjs";

const { values: options } = parseArgs({
  options: {
    api: { type: "string", default: "http://localhost:8085" },
    only: { type: "string" },
    loaders: { type: "boolean", default: false },
  },
});
const base = options.api.replace(/\/$/, "");
const artwork = new URL(
  options.loaders ? "../artwork/loaders/" : "../artwork/studies/",
  import.meta.url,
);
const SIMULATED = "Simulated test review. No person has reviewed this drawing.";

const headersFor = await studioTeam(base);

async function call(method, path, body) {
  const headers = { ...headersFor(path) };
  if (body !== undefined && !(body instanceof FormData))
    headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
  });
  const text = await response.text();
  const answer = text ? JSON.parse(text) : null;
  return { status: response.status, answer };
}

async function must(method, path, body) {
  const { status, answer } = await call(method, path, body);
  if (status >= 300) {
    const details = answer?.fieldErrors ? ` ${JSON.stringify(answer.fieldErrors)}` : "";
    throw new Error(`${method} ${path}: ${status} ${answer?.message ?? ""}${details}`);
  }
  return answer;
}

async function submit(record) {
  const file = new FormData();
  const svg = readFileSync(new URL(`${record.id}.svg`, artwork));
  file.append("file", new Blob([svg], { type: "image/svg+xml" }), `${record.id}.svg`);
  const { sha256 } = await must("POST", "/api/sources", file);
  const converted = await must("POST", `/api/sources/${sha256}/conversions?kind=${record.kind}`);
  if (!converted.ok) throw new Error(`${record.id}: ${JSON.stringify(converted.issues)}`);
  const fields = {
    nameEn: `${record.nameEn} (study)`,
    nameKm: record.nameKm,
    purpose: record.purpose ?? "",
    summary: record.summary,
    culturalClaims: record.culturalClaims,
    creator: record.creator,
    source: record.source,
    reuseTerms: record.reuseTerms,
    permissionEvidence: record.permissionEvidence,
    color: converted.color,
    artwork: converted.artwork,
  };
  const { id, kind } = record;
  const draft = await must("POST", "/api/applications", { id, kind, fields });
  await must("POST", `/api/applications/${id}/revisions/1/submit`, {
    expectedVersion: draft.version,
    fields,
  });
}

/** One decision on revision 1, made with its current version. */
async function decide(id, action, body = {}) {
  const { version } = await must("GET", `/api/applications/${id}`);
  await must("POST", `/api/applications/${id}/revisions/1/${action}`, {
    expectedVersion: version,
    ...body,
  });
}

const records = JSON.parse(readFileSync(new URL("records.json", artwork), "utf8")).map((record) =>
  options.loaders ? { ...record, kind: "loader" } : record,
);
const only = options.only?.split(",");

const added = [];
for (const record of records.filter(({ id }) => !only || only.includes(id))) {
  const existing = await call("GET", `/api/public/assets/${record.id}`);
  if (existing.status === 200) {
    console.log(`  - ${record.id} is already published`);
    continue;
  }
  await submit(record);
  added.push(record);
  console.log(`  ✓ ${record.id} submitted`);
}

if (added.length > 0) {
  for (const { id } of added) await decide(id, "approve", { note: SIMULATED });

  for (const { id, culturalClaims, openQuestions } of added) {
    await decide(id, "cultural-review", {
      decision: "approved",
      reviewerName: "Simulated reviewer (not a person)",
      reviewedOn: new Date().toISOString().slice(0, 10),
      evidence: SIMULATED,
      note: ["Still to be checked by a specialist.", ...openQuestions].join(" "),
      claims: culturalClaims.map((_, index) => ({ claim: index + 1, decision: "accepted" })),
    });
  }

  for (const { id } of added) await decide(id, "publish");
}
console.log(`${added.length} ${options.loaders ? "loaders" : "studies"} published at ${base}.`);
