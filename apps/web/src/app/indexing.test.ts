/** What search engines are told: the sitemap, robots.txt and Studio's exclusion. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SITE_URL } from "../lib/site";
import robots from "./robots";
import sitemap from "./sitemap";

const recorded = JSON.parse(
  readFileSync(new URL("../lib/api/recorded/public-asset.json", import.meta.url), "utf8"),
) as Record<string, unknown>;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("sitemap", () => {
  it("lists the public pages and every page of published assets", async () => {
    const fetched = vi.fn((url: string) => {
      const page = Number(new URL(url).searchParams.get("page"));
      return Promise.resolve(
        Response.json(
          { items: [recorded], page, size: 100, totalItems: 101, totalPages: 2 },
          { headers: { date: new Date().toUTCString() } },
        ),
      );
    });
    vi.stubGlobal("fetch", fetched);
    const entries = await sitemap();
    const urls = entries.map(({ url }) => url);
    for (const path of ["/", "/catalog", "/docs", "/docs/borders", "/docs/studies/amalaka"]) {
      expect(urls).toContain(`${SITE_URL}${path}`);
    }
    expect(fetched).toHaveBeenCalledTimes(2);
    expect(entries.filter(({ url }) => url === `${SITE_URL}/assets/contract-gate`)).toEqual([
      { url: `${SITE_URL}/assets/contract-gate`, lastModified: recorded.publishedAt },
      { url: `${SITE_URL}/assets/contract-gate`, lastModified: recorded.publishedAt },
    ]);
    expect(urls.filter((url) => url.includes("/studio"))).toEqual([]);
  });

  it("still lists the other pages when the API cannot be reached", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    const urls = (await sitemap()).map(({ url }) => url);
    expect(urls).toContain(`${SITE_URL}/catalog`);
    expect(urls.filter((url) => url.includes("/assets/"))).toEqual([]);
  });
});

describe("robots.txt", () => {
  it("names the sitemap and leaves Studio open to crawlers, so they can read its noindex", () => {
    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: `${SITE_URL}/sitemap.xml`,
    });
    const studio = readFileSync(new URL("./studio/layout.tsx", import.meta.url), "utf8");
    expect(studio).toContain("robots: { index: false, follow: false }");
  });
});
