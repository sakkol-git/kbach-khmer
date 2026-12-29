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
  filtersFromParams,
  filtersToSearch,
  findEntry,
  withoutFixtureIds,
} from "./catalog";

const libraryManifest = JSON.parse(
  readFileSync(new URL("../../../../packages/kbach-khmer/package.json", import.meta.url), "utf8"),
) as { exports: Record<string, unknown> };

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
      // Every static entry is a package fixture.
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
      expect(item.reuseTerms).toContain("MIT License");
      expect(item.culturalClaims).toEqual([]);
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

  it("maps categories to the API's asset kinds", () => {
    expect(CATEGORY_KIND).toEqual({ border: "horizontal-border", icon: "icon" });
  });
});
