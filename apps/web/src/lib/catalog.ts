/**
 * Catalog records for the website.
 *
 * Every entry pairs a library asset definition (rendering data) with the
 * documentation record described in document 06. Until reviewed artwork and
 * the backend exist, the catalog is a static list built from the library's
 * development fixtures. None of them is Khmer artwork, so their Khmer name,
 * source, reuse terms and cultural notes are deliberately empty.
 */
import type { HorizontalBorderAsset } from "kbach-khmer";
import { devDottedBorder } from "kbach-khmer/fixtures/dev-dotted-border";
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";
import { devSteppedBorder } from "kbach-khmer/fixtures/dev-stepped-border";

export type CategoryId = "border";

export const CATEGORIES: readonly { id: CategoryId; label: string }[] = [
  { id: "border", label: "Borders" },
];

export type ReviewFilter = "all" | "approved" | "not-reviewed";

export interface CatalogEntry {
  /** Stable asset identifier, also the URL segment. */
  readonly id: string;
  readonly asset: HorizontalBorderAsset;
  readonly category: CategoryId;
  /** Reviewed Khmer display name. `null` until reviewed. */
  readonly nameKm: string | null;
  /** English display name (for fixtures, a technical label). */
  readonly nameEn: string;
  /** Extra searchable spellings, kept separately from the reviewed names. */
  readonly aliases: readonly string[];
  readonly summary: string;
  readonly creator: string;
  /** Source record, or `null` when there is none. */
  readonly source: string | null;
  /** Reuse terms, or `null` when no terms have been decided. */
  readonly reuseTerms: string | null;
  /** Sourced and reviewed cultural statements. */
  readonly culturalNotes: readonly string[];
  /** Package subpath and export name a developer imports. */
  readonly importPath: string;
  readonly exportName: string;
  readonly isDevelopmentFixture: boolean;
}

function fixture(
  asset: HorizontalBorderAsset,
  exportName: string,
  nameEn: string,
  summary: string,
  aliases: readonly string[],
): CatalogEntry {
  return {
    id: asset.id,
    asset,
    category: "border",
    nameKm: null,
    nameEn,
    aliases,
    summary,
    creator: asset.provenance.kind === "development-fixture" ? asset.provenance.author : "",
    source: null,
    reuseTerms: null,
    culturalNotes: [],
    importPath: `kbach-khmer/fixtures/${asset.id}`,
    exportName,
    isDevelopmentFixture: true,
  };
}

export const CATALOG: readonly CatalogEntry[] = [
  fixture(
    devGeometricBorder,
    "devGeometricBorder",
    "Geometric test border",
    "Top and bottom rules with diamonds and dots. Half-diamonds at each edge join across tiles, which makes seams easy to spot.",
    ["diamond", "geometric", "fixture"],
  ),
  fixture(
    devSteppedBorder,
    "devSteppedBorder",
    "Stepped test border",
    "A symmetric stepped silhouette on a baseline. Useful for checking straight edges and proportions at small sizes.",
    ["stepped", "steps", "fixture"],
  ),
  fixture(
    devDottedBorder,
    "devDottedBorder",
    "Dotted test border",
    "Alternating large and small dots between two thin rules. Useful for checking curves and fine detail.",
    ["dots", "dotted", "fixture"],
  ),
];

export function findEntry(id: string): CatalogEntry | undefined {
  return CATALOG.find((entry) => entry.id === id);
}

/** Lowercase, Unicode-normalized form used for matching in either script. */
export function normalizeQuery(value: string): string {
  return value.normalize("NFC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

export interface CatalogFilters {
  readonly query: string;
  readonly category: CategoryId | "all";
  readonly review: ReviewFilter;
}

export const DEFAULT_FILTERS: CatalogFilters = { query: "", category: "all", review: "all" };

/** Entries matching the search text (Khmer or English names, aliases, id) and filters. */
export function filterCatalog(
  entries: readonly CatalogEntry[],
  filters: CatalogFilters,
): CatalogEntry[] {
  const query = normalizeQuery(filters.query);
  return entries.filter((entry) => {
    if (filters.category !== "all" && entry.category !== filters.category) return false;
    if (filters.review !== "all" && entry.asset.review.status !== filters.review) return false;
    if (query === "") return true;
    const haystack = [entry.nameKm ?? "", entry.nameEn, entry.id, ...entry.aliases].map(
      normalizeQuery,
    );
    return haystack.some((text) => text.includes(query));
  });
}

/** Read filters from URL search parameters, ignoring unknown values. */
export function filtersFromParams(params: { get(name: string): string | null }): CatalogFilters {
  const category = params.get("category");
  const review = params.get("review");
  return {
    query: params.get("q") ?? "",
    category: CATEGORIES.some((c) => c.id === category) ? (category as CategoryId) : "all",
    review: review === "approved" || review === "not-reviewed" ? review : "all",
  };
}

/** Query string for the filters; default values are left out. */
export function filtersToSearch(filters: CatalogFilters): string {
  const params = new URLSearchParams();
  if (filters.query.trim() !== "") params.set("q", filters.query.trim());
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.review !== "all") params.set("review", filters.review);
  const search = params.toString();
  return search === "" ? "" : `?${search}`;
}

/**
 * How many entries each review-status option would show, given the current
 * search text and category. Counts come from the catalog itself, so the
 * filter never advertises results it cannot show.
 */
export function reviewCounts(
  entries: readonly CatalogEntry[],
  filters: CatalogFilters,
): Record<ReviewFilter, number> {
  const matching = filterCatalog(entries, { ...filters, review: "all" });
  const count = (status: ReviewFilter) =>
    matching.filter((entry) => entry.asset.review.status === status).length;
  return {
    all: matching.length,
    approved: count("approved"),
    "not-reviewed": count("not-reviewed"),
  };
}
