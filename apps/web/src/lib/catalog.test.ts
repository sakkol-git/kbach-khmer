import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateBorderAsset } from "kbach-khmer";
import {
  CATALOG,
  DEFAULT_FILTERS,
  filterCatalog,
  filtersFromParams,
  filtersToSearch,
  findEntry,
  normalizeQuery,
  reviewCounts,
  type CatalogEntry,
} from "./catalog";

const libraryManifest = JSON.parse(
  readFileSync(new URL("../../../../packages/kbach-khmer/package.json", import.meta.url), "utf8"),
) as { exports: Record<string, unknown> };

function entry(overrides: Partial<CatalogEntry>): CatalogEntry {
  const base = CATALOG[0];
  if (!base) throw new Error("catalog is empty");
  return { ...base, ...overrides };
}

describe("catalog integrity", () => {
  it("contains only valid assets with unique ids", () => {
    expect(CATALOG.length).toBeGreaterThan(0);
    for (const item of CATALOG) expect(validateBorderAsset(item.asset)).toBe(item.asset);
    const ids = CATALOG.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses import paths the library actually exports", () => {
    for (const item of CATALOG) {
      const subpath = `./${item.importPath.replace(/^kbach-khmer\//, "")}`;
      expect(libraryManifest.exports, item.id).toHaveProperty([subpath]);
    }
  });

  it("marks every development fixture honestly", () => {
    for (const item of CATALOG.filter((i) => i.isDevelopmentFixture)) {
      expect(item.asset.provenance.kind).toBe("development-fixture");
      expect(item.asset.review.status).toBe("not-reviewed");
      expect(item.nameKm).toBeNull();
      expect(item.reuseTerms).toBeNull();
      expect(item.culturalNotes).toEqual([]);
    }
  });

  it("finds entries by id", () => {
    expect(findEntry("dev-geometric-border")?.exportName).toBe("devGeometricBorder");
    expect(findEntry("missing")).toBeUndefined();
  });
});

describe("normalizeQuery", () => {
  it("trims, lowercases and collapses whitespace", () => {
    expect(normalizeQuery("  Geometric   TEST ")).toBe("geometric test");
  });

  it("normalizes to NFC so composed and decomposed text match", () => {
    expect(normalizeQuery("é")).toBe("é");
  });
});

describe("filterCatalog", () => {
  it("returns everything for the default filters", () => {
    expect(filterCatalog(CATALOG, DEFAULT_FILTERS)).toHaveLength(CATALOG.length);
  });

  it("matches English names, aliases and ids case-insensitively", () => {
    const byName = filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "STEPPED" });
    expect(byName.map((e) => e.id)).toEqual(["dev-stepped-border"]);
    const byAlias = filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "diamond" });
    expect(byAlias.map((e) => e.id)).toEqual(["dev-geometric-border"]);
    const byId = filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "dev-dotted" });
    expect(byId.map((e) => e.id)).toEqual(["dev-dotted-border"]);
  });

  it("matches Khmer names, including decomposed input", () => {
    // Test-only record: the Khmer string is a search fixture, not a reviewed name.
    const khmer = entry({ id: "km-test", nameKm: "ក្បាច់" });
    const results = filterCatalog([khmer], {
      ...DEFAULT_FILTERS,
      query: " ក្បា ".normalize("NFD"),
    });
    expect(results).toHaveLength(1);
  });

  it("filters by review status and category", () => {
    expect(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, review: "approved" })).toEqual([]);
    expect(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, review: "not-reviewed" })).toHaveLength(
      CATALOG.length,
    );
    expect(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, category: "border" })).toHaveLength(
      CATALOG.length,
    );
  });

  it("returns nothing for an unmatched query", () => {
    expect(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "zzz" })).toEqual([]);
  });
});

describe("reviewCounts", () => {
  it("counts the catalog by review status", () => {
    const notReviewed = CATALOG.filter((e) => e.asset.review.status === "not-reviewed").length;
    expect(reviewCounts(CATALOG, DEFAULT_FILTERS)).toEqual({
      all: CATALOG.length,
      approved: CATALOG.length - notReviewed,
      "not-reviewed": notReviewed,
    });
  });

  it("follows the search text but not the selected review status", () => {
    const counts = reviewCounts(CATALOG, { query: "dotted", category: "all", review: "approved" });
    expect(counts.all).toBe(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "dotted" }).length);
    expect(counts.all).toBe(1);
    expect(reviewCounts(CATALOG, { ...DEFAULT_FILTERS, query: "zzz" }).all).toBe(0);
  });

  it("counts an approved entry when one exists", () => {
    const base = entry({});
    const approved = entry({
      id: "approved-example",
      asset: { ...base.asset, review: { ...base.asset.review, status: "approved" } },
    });
    expect(reviewCounts([base, approved], DEFAULT_FILTERS)).toEqual({
      all: 2,
      approved: 1,
      "not-reviewed": 1,
    });
  });
});

describe("URL filters", () => {
  it("round-trips filters through the query string", () => {
    const filters = { query: "dots", category: "border", review: "not-reviewed" } as const;
    const search = filtersToSearch(filters);
    expect(search).toBe("?q=dots&category=border&review=not-reviewed");
    expect(filtersFromParams(new URLSearchParams(search))).toEqual(filters);
  });

  it("omits defaults and ignores unknown values", () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
    expect(filtersFromParams(new URLSearchParams("category=x&review=y"))).toEqual(DEFAULT_FILTERS);
  });
});
