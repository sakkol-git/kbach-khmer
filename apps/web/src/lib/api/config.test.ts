import { afterEach, beforeEach, expect, it, vi } from "vitest";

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
