import { describe, expect, it } from "vitest";
import { CATEGORY_KIND, DEFAULT_FILTERS, filtersFromParams, filtersToSearch } from "./catalog";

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

describe("catalog pages", () => {
  it("ignores page numbers that are not positive whole numbers", () => {
    for (const page of ["0", "-1", "1.5", "abc", "10001"]) {
      expect(filtersFromParams(new URLSearchParams({ page })).page, page).toBe(0);
    }
    expect(filtersFromParams(new URLSearchParams({ page: "4" })).page).toBe(3);
  });

  it("caps the search text", () => {
    expect(filtersFromParams(new URLSearchParams({ q: "x".repeat(500) })).query).toHaveLength(100);
  });

  it("maps categories to the API's asset kinds", () => {
    expect(CATEGORY_KIND).toEqual({
      border: "horizontal-border",
      pattern: "repeating-pattern",
      icon: "icon",
      loader: "loader",
    });
  });
});
