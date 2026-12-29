import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderIcon, validateBorderAsset, validateIconAsset } from "kbach-khmer";
import {
  BORDERS,
  CATALOG,
  CATEGORY_KIND,
  CATEGORIES,
  ICONS,
  DEFAULT_FILTERS,
  filterCatalog,
  filtersFromParams,
  filtersToSearch,
  findEntry,
  listsFixtures,
  normalizeQuery,
  reviewCounts,
  withoutFixtureIds,
  type BorderEntry,
  type CatalogEntry,
} from "./catalog";

const libraryManifest = JSON.parse(
  readFileSync(new URL("../../../../packages/kbach-khmer/package.json", import.meta.url), "utf8"),
) as { exports: Record<string, unknown> };

function entry(overrides: Partial<BorderEntry>): BorderEntry {
  const base = BORDERS[0];
  if (!base) throw new Error("catalog has no border");
  return { ...base, ...overrides };
}

const ids = (entries: readonly CatalogEntry[]) => entries.map((e) => e.id);

describe("catalog integrity", () => {
  it("contains only valid assets with unique ids", () => {
    expect(CATALOG.length).toBeGreaterThan(0);
    for (const item of CATALOG) {
      if (item.kind === "border") expect(validateBorderAsset(item.asset)).toBe(item.asset);
      else expect(validateIconAsset(item.asset)).toBe(item.asset);
    }
    const ids = CATALOG.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses import paths the library actually exports", () => {
    for (const item of CATALOG) {
      // Every static entry is a package fixture; API publications never have an export.
      expect(item.importPath, item.id).not.toBeNull();
      expect(item.publication).toBeNull();
      const subpath = `./${(item.importPath ?? "").replace(/^kbach-khmer\//, "")}`;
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

  it("keeps kind, category and asset type in step", () => {
    for (const item of CATALOG) {
      expect(item.category).toBe(item.kind);
      expect(item.asset.kind).toBe(item.kind === "icon" ? "icon" : "horizontal-border");
    }
    expect(BORDERS.length + ICONS.length).toBe(CATALOG.length);
    expect(ICONS.map((i) => i.id)).toEqual(["dev-doorway", "dev-book", "dev-woven-tile"]);
    for (const category of CATEGORIES) {
      expect(
        CATALOG.some((item) => item.category === category.id),
        category.id,
      ).toBe(true);
    }
  });

  it("states an intended use for every icon, with an example action only for functional ones", () => {
    for (const icon of ICONS) {
      expect(icon.intendedUse.length).toBeGreaterThan(20);
      expect(icon.exampleAction === null).toBe(icon.asset.purpose === "decorative");
      expect(renderIcon(icon.asset).svg).toContain('aria-hidden="true"');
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
    expect(ids(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, category: "border" }))).toEqual(
      ids(BORDERS),
    );
    expect(ids(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, category: "icon" }))).toEqual(
      ids(ICONS),
    );
  });

  it("combines search, category and review across a mixed catalog", () => {
    // A border-only word finds only that border.
    expect(ids(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "dot" }))).toEqual([
      "dev-dotted-border",
    ]);
    // "fixture" is an alias of every entry; the category narrows it.
    expect(
      ids(filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "fixture", category: "icon" })),
    ).toEqual(ids(ICONS));
    // A border-only word inside the Icons category gives an empty result.
    expect(
      filterCatalog(CATALOG, { ...DEFAULT_FILTERS, query: "stepped", category: "icon" }),
    ).toEqual([]);
    // An icon found by alias, with the review filter.
    expect(
      ids(
        filterCatalog(CATALOG, {
          ...DEFAULT_FILTERS,
          query: "WEAVE",
          review: "not-reviewed",
        }),
      ),
    ).toEqual(["dev-woven-tile"]);
    expect(
      filterCatalog(CATALOG, {
        ...DEFAULT_FILTERS,
        query: "weave",
        category: "icon",
        review: "approved",
      }),
    ).toEqual([]);
  });

  it("matches Khmer names on icon entries too", () => {
    const icon = ICONS[0];
    if (!icon) throw new Error("no icon");
    // Test-only record: the Khmer string is a search fixture, not a reviewed name.
    const khmer = { ...icon, id: "km-icon-test", nameKm: "ទ្វារ" };
    expect(
      filterCatalog([...BORDERS, khmer], { ...DEFAULT_FILTERS, query: "ទ្វា", category: "icon" }),
    ).toEqual([khmer]);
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

  it("follows the selected category", () => {
    expect(reviewCounts(CATALOG, { ...DEFAULT_FILTERS, category: "icon" }).all).toBe(ICONS.length);
    expect(reviewCounts(CATALOG, { ...DEFAULT_FILTERS, category: "border" }).all).toBe(
      BORDERS.length,
    );
  });

  it("follows the search text but not the selected review status", () => {
    const counts = reviewCounts(CATALOG, {
      ...DEFAULT_FILTERS,
      query: "dotted",
      review: "approved",
    });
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
    const filters = {
      query: "dots",
      category: "border",
      review: "not-reviewed",
      page: 2,
    } as const;
    const search = filtersToSearch(filters);
    // The URL counts pages from 1.
    expect(search).toBe("?q=dots&category=border&review=not-reviewed&page=3");
    expect(filtersFromParams(new URLSearchParams(search))).toEqual(filters);
  });

  it("gives the Icons category its own shareable URL", () => {
    const search = filtersToSearch({ ...DEFAULT_FILTERS, category: "icon" });
    expect(search).toBe("?category=icon");
    expect(filtersFromParams(new URLSearchParams(search)).category).toBe("icon");
  });

  it("omits defaults and ignores unknown values", () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
    expect(filtersFromParams(new URLSearchParams("category=x&review=y"))).toEqual(DEFAULT_FILTERS);
  });
});

describe("published pages and fixture IDs", () => {
  it("ignores page numbers that are not positive whole numbers", () => {
    for (const page of ["0", "-1", "1.5", "abc", "10001"]) {
      expect(filtersFromParams(new URLSearchParams({ page })).page, page).toBe(0);
    }
    expect(filtersFromParams(new URLSearchParams({ page: "4" })).page).toBe(3);
  });

  it("caps the search text", () => {
    expect(filtersFromParams(new URLSearchParams({ q: "x".repeat(500) })).query).toHaveLength(100);
  });

  it("keeps a fixture's ID for the fixture when a published entry collides", () => {
    const [fixture] = CATALOG;
    if (!fixture) throw new Error("no fixture");
    const colliding = { id: fixture.id, from: "api" };
    const distinct = { id: "gate-icon", from: "api" };
    expect(withoutFixtureIds([colliding, distinct])).toEqual([distinct]);
  });

  it("lists fixtures once, on the last published page", () => {
    const pagesWithFixtures = (total: number) =>
      [0, 1, 2, 3, 8].filter((page) => listsFixtures(page, total));
    expect(pagesWithFixtures(0)).toEqual([0]);
    expect(pagesWithFixtures(1)).toEqual([0]);
    expect(pagesWithFixtures(3)).toEqual([2]);
  });

  it("maps categories to the API's asset kinds", () => {
    expect(CATEGORY_KIND).toEqual({ border: "horizontal-border", icon: "icon" });
  });
});
