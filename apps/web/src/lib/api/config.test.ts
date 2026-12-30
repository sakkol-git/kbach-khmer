import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { studioForwarding } from "./config";

/** Load the API modules as a site built with these settings would. */
async function requestsOf(demo: string | undefined) {
  vi.stubEnv("NEXT_PUBLIC_KHMERCANVAS_API_URL", "https://api.example/");
  vi.stubEnv("NEXT_PUBLIC_KHMERCANVAS_DEMO", demo);
  const urls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      urls.push(url);
      return Promise.reject(new TypeError("offline"));
    }),
  );
  const { listPublicAssets, getPublicAsset } = await import("./public");
  const { studioApi } = await import("./client");
  await Promise.allSettled([
    listPublicAssets({ page: 0, size: 1 }),
    getPublicAsset("sample"),
    studioApi.session(),
  ]);
  return urls;
}

const CATALOG_URLS = [
  "https://api.example/api/public/assets?page=0&size=1",
  "https://api.example/api/public/assets/sample",
];

beforeEach(() => vi.resetModules());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("sends everything to the API by default", async () => {
  expect(await requestsOf(undefined)).toEqual([
    ...CATALOG_URLS,
    "https://api.example/api/studio/session",
  ]);
});

it("sends only Studio through the website on a demo site", async () => {
  expect(await requestsOf("true")).toEqual([...CATALOG_URLS, "/api/studio/session"]);
});

it("forwards an area's own address without a slash at the end", () => {
  const rules = studioForwarding("https://api.example");
  for (const area of ["studio", "applications", "sources"]) {
    expect(rules).toContainEqual({
      source: `/api/${area}`,
      destination: `https://api.example/api/${area}`,
    });
  }
  // `:path*` also matches nothing, and Vercel then keeps the slash before it.
  expect(rules.filter((rule) => rule.source.includes("*"))).toEqual([]);
});

it("calls a recorded review a verification only outside a demo site", async () => {
  expect((await import("../catalog")).REVIEWED_TEXT).toBe("Culturally verified");
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_KHMERCANVAS_DEMO", "true");
  expect((await import("../catalog")).REVIEWED_TEXT).toBe("Test review only");
});

it.each([
  [undefined, "approved", "test-review"],
  ["true", "test-review", "approved"],
])("shows only its own kind of recorded review, demo %s", async (demo, own, other) => {
  vi.stubEnv("NEXT_PUBLIC_KHMERCANVAS_DEMO", demo);
  const recorded = JSON.parse(
    readFileSync(new URL("./recorded/public-asset.json", import.meta.url), "utf8"),
  ) as { publication: object };
  const { listPublicAssets, publicEntry } = await import("./public");
  const reviewedOn = (culturalReview: string) =>
    publicEntry({ ...recorded, publication: { ...recorded.publication, culturalReview } })
      .publication?.culturallyReviewedOn;
  expect(reviewedOn(own)).toBe("2026-12-28");
  expect(reviewedOn(other)).toBeNull();

  const fetched = vi
    .fn<(url: string) => Promise<never>>()
    .mockRejectedValue(new TypeError("offline"));
  vi.stubGlobal("fetch", fetched);
  await listPublicAssets({ culturalReview: "approved" }).catch(() => undefined);
  expect(fetched.mock.calls[0]?.[0]).toContain(`culturalReview=${own}`);
});
