#!/usr/bin/env node
/**
 * Send the drawings in `artwork/studies/`, or with `--loaders` the loading
 * animations in `artwork/loaders/`, through the whole Studio
 * workflow, using the test accounts: a designer submits, a reviewer approves,
 * a cultural reviewer decides and a publisher publishes.
 *
 * No person takes part. Every review it records says that it is simulated, and
 * the script refuses a Studio that has no test accounts. Never run it against
 * a server with real artwork.
 *
 * Usage: pnpm submit:studies [--loaders] [--api <url>] [--only a,b]
 *
 * A demo server also needs its access code in KHMERCANVAS_DEMO_ACCESS_CODE.
 * Drawings the server already has are left alone. Repeating patterns are left
 * out, because the API does not accept them yet.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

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

let cookies = new Map();
let csrf = "";

async function call(method, path, body) {
  const headers = { Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join("; ") };
  if (method !== "GET") headers["X-CSRF-TOKEN"] = csrf;
  if (body !== undefined && !(body instanceof FormData))
    headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
  });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    cookies.set(pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1));
  }
  const text = await response.text();
  const answer = text ? JSON.parse(text) : null;
  if (answer?.csrfToken) csrf = answer.csrfToken;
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

/** Open Studio's test accounts, or stop when this server has none. */
async function openStudio() {
  const session = await must("GET", "/api/studio/session");
  if (session.mode !== "simulator" && session.mode !== "demo") {
    throw new Error(`Studio at ${base} has no test accounts (mode "${session.mode}").`);
  }
  if (!session.codeRequired) return session.identities;
  const code = process.env.KHMERCANVAS_DEMO_ACCESS_CODE;
  if (!code) throw new Error("Set KHMERCANVAS_DEMO_ACCESS_CODE to the demo's access code.");
  return (await must("POST", "/api/studio/demo/access", { code })).identities;
}

async function signIn(identities, role) {
  const identity = identities.find(({ displayName }) => displayName.endsWith(`· ${role}`));
  if (!identity) throw new Error(`There is no test account for "${role}".`);
  const session = await must("GET", "/api/studio/session");
  if (session.member) {
    await must("POST", "/api/studio/logout");
    await must("GET", "/api/studio/session");
  }
  const ticket = await must("POST", "/api/studio/simulator/launch", { userId: identity.id });
  await must("POST", "/api/studio/callback", ticket);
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

const records = JSON.parse(readFileSync(new URL("records.json", artwork), "utf8"))
  .map((record) => (options.loaders ? { ...record, kind: "loader" } : record))
  .filter(({ kind }) => kind !== "repeating-pattern");
const only = options.only?.split(",");
const identities = await openStudio();

await signIn(identities, "Designer");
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
  await signIn(identities, "Reviewer");
  for (const { id } of added) await decide(id, "approve", { note: SIMULATED });

  await signIn(identities, "Cultural reviewer");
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

  await signIn(identities, "Publisher");
  for (const { id } of added) await decide(id, "publish");
}
await must("POST", "/api/studio/logout");
console.log(`${added.length} ${options.loaders ? "loaders" : "studies"} published at ${base}.`);
