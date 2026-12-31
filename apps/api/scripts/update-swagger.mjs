#!/usr/bin/env node
// Rewrites meakea/swagger.json, the file that registers this app at MEAKEA, from a running API.
//
//   node scripts/update-swagger.mjs
//
// The API must run on this machine with the `local` profile. BASE_URL defaults to
// http://localhost:8085. The server address in the file is kept.

import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../meakea/swagger.json", import.meta.url);
const base = (process.env.BASE_URL ?? "http://localhost:8085").replace(/\/$/, "");

const response = await fetch(`${base}/v3/api-docs/public-catalog`);
if (!response.ok) throw new Error(`${base} answered ${response.status}. Use the local profile.`);
const { openapi, info, paths, components } = await response.json();
const { servers } = JSON.parse(readFileSync(FILE, "utf8"));
writeFileSync(FILE, `${JSON.stringify({ openapi, info, servers, paths, components }, null, 2)}\n`);
console.log(`Updated meakea/swagger.json. Server address: ${servers[0].url}`);
