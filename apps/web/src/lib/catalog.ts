/**
 * Catalog records for the website.
 *
 * Every entry pairs a library asset definition (rendering data) with the
 * documentation record described in document 06. Until reviewed artwork and
 * the backend exist, the catalog is a static list built from the library's
 * development fixtures. None of them is Khmer artwork, so their Khmer name,
 * source, reuse terms and cultural notes are deliberately empty.
 *
 * Entries are a discriminated union on `kind`: a border repeats along a line
 * and is rendered with `renderBorder`; an icon is one square drawing rendered
 * with `renderIcon`. Code that needs the asset geometry checks `kind` first.
 */
import type { HorizontalBorderAsset, IconAsset, IconPurpose } from "kbach-khmer";
import { devBook } from "kbach-khmer/fixtures/dev-book";
import { devDoorway } from "kbach-khmer/fixtures/dev-doorway";
import { devDottedBorder } from "kbach-khmer/fixtures/dev-dotted-border";
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";
import { devSteppedBorder } from "kbach-khmer/fixtures/dev-stepped-border";
import { devWovenTile } from "kbach-khmer/fixtures/dev-woven-tile";

export type CategoryId = "border" | "icon";

export const CATEGORIES: readonly { id: CategoryId; label: string }[] = [
  { id: "border", label: "Borders" },
  { id: "icon", label: "Icons" },
];

/** Singular label for one entry of a category, e.g. on a card. */
export const CATEGORY_SINGULAR: Record<CategoryId, string> = { border: "Border", icon: "Icon" };

export type ReviewFilter = "all" | "approved" | "not-reviewed";

interface EntryBase {
  /** Stable asset identifier, also the URL segment. */
  readonly id: string;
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
  /**
   * Package subpath and export name a developer imports, or `null` when the
   * asset has no package export (web publication alone does not create one).
   */
  readonly importPath: string | null;
  readonly exportName: string | null;
  readonly isDevelopmentFixture: boolean;
  /**
   * Synthetic record published through the local workflow demonstration.
   * Never reviewed Khmer artwork.
   */
  readonly isDemo: boolean;
}

/** A border: one repeat unit tiled along a line. */
export interface BorderEntry extends EntryBase {
  readonly kind: "border";
  readonly category: "border";
  readonly asset: HorizontalBorderAsset;
  readonly importPath: string;
  readonly exportName: string;
}

/** An icon: one square drawing at a chosen size. */
export interface IconEntry extends EntryBase {
  readonly kind: "icon";
  readonly category: "icon";
  readonly asset: IconAsset;
  /**
   * What the icon is for, in plain words. A functional icon names an action or
   * object and needs an accessible name where it is used; a decorative one
   * only adds visual character and is hidden from assistive technology.
   */
  readonly intendedUse: string;
  /**
   * Placeholder action word for code examples, e.g. "Open". `null` for a
   * decorative icon, which should not stand alone in a control.
   */
  readonly exampleAction: string | null;
}

export type CatalogEntry = BorderEntry | IconEntry;

export function isBorderEntry(entry: CatalogEntry): entry is BorderEntry {
  return entry.kind === "border";
}

export function isIconEntry(entry: CatalogEntry): entry is IconEntry {
  return entry.kind === "icon";
}

/** Plain-language label for an icon purpose. */
export const PURPOSE_LABEL: Record<IconPurpose, string> = {
  functional: "Functional",
  decorative: "Decorative",
};

interface FixtureText {
  readonly exportName: string;
  readonly nameEn: string;
  readonly summary: string;
  readonly aliases: readonly string[];
}

function fixtureRecord(asset: HorizontalBorderAsset | IconAsset, text: FixtureText) {
  return {
    id: asset.id,
    nameKm: null,
    nameEn: text.nameEn,
    aliases: text.aliases,
    summary: text.summary,
    creator: asset.provenance.kind === "development-fixture" ? asset.provenance.author : "",
    source: null,
    reuseTerms: null,
    culturalNotes: [],
    importPath: `kbach-khmer/fixtures/${asset.id}`,
    exportName: text.exportName,
    isDevelopmentFixture: true,
    isDemo: false,
  } as const;
}

function borderFixture(asset: HorizontalBorderAsset, text: FixtureText): BorderEntry {
  return { ...fixtureRecord(asset, text), kind: "border", category: "border", asset };
}

function iconFixture(
  asset: IconAsset,
  text: FixtureText & { intendedUse: string; exampleAction: string | null },
): IconEntry {
  const { intendedUse, exampleAction, ...rest } = text;
  return {
    ...fixtureRecord(asset, rest),
    kind: "icon",
    category: "icon",
    asset,
    intendedUse,
    exampleAction,
  };
}

export const CATALOG: readonly CatalogEntry[] = [
  borderFixture(devGeometricBorder, {
    exportName: "devGeometricBorder",
    nameEn: "Geometric test border",
    summary:
      "Top and bottom rules with diamonds and dots. Half-diamonds at each edge join across tiles, which makes seams easy to spot.",
    aliases: ["diamond", "geometric", "fixture"],
  }),
  borderFixture(devSteppedBorder, {
    exportName: "devSteppedBorder",
    nameEn: "Stepped test border",
    summary:
      "A symmetric stepped silhouette on a baseline. Useful for checking straight edges and proportions at small sizes.",
    aliases: ["stepped", "steps", "fixture"],
  }),
  borderFixture(devDottedBorder, {
    exportName: "devDottedBorder",
    nameEn: "Dotted test border",
    summary:
      "Alternating large and small dots between two thin rules. Useful for checking curves and fine detail.",
    aliases: ["dots", "dotted", "fixture"],
  }),
  iconFixture(devDoorway, {
    exportName: "devDoorway",
    nameEn: "Doorway test icon",
    summary:
      "A stepped doorway outline with a pointed opening, standing on a threshold. Useful for checking diagonals and a solid silhouette at 16 px.",
    aliases: ["doorway", "door", "gate", "icon", "fixture"],
    intendedUse:
      "Test of a functional icon, such as one labelling an “Open” or “Enter” action. A functional icon needs an accessible name where it is used.",
    exampleAction: "Open",
  }),
  iconFixture(devBook, {
    exportName: "devBook",
    nameEn: "Book test icon",
    summary:
      "An open book with two pages and a cover edge. Useful for checking thin gaps and slanted edges at small sizes.",
    aliases: ["book", "read", "icon", "fixture"],
    intendedUse:
      "Test of a functional icon, such as one labelling a “Read” or “Guide” link. A functional icon needs an accessible name where it is used.",
    exampleAction: "Read",
  }),
  iconFixture(devWovenTile, {
    exportName: "devWovenTile",
    nameEn: "Woven tile test icon",
    summary:
      "A framed square with solid and striped cells. Useful for checking fine parallel lines, which blur first at small sizes.",
    aliases: ["woven", "weave", "tile", "pattern", "icon", "fixture"],
    intendedUse:
      "Test of a decorative icon: it labels no action and is hidden from assistive technology where it is used.",
    exampleAction: null,
  }),
];

/** Entries the public catalog lists: package assets plus any extra (published) ones. */
export function catalogWith(extra: readonly CatalogEntry[]): readonly CatalogEntry[] {
  if (extra.length === 0) return CATALOG;
  const taken = new Set(CATALOG.map((entry) => entry.id));
  return [...CATALOG, ...extra.filter((entry) => !taken.has(entry.id))];
}

/** Borders only, e.g. for the homepage border demo. */
export const BORDERS: readonly BorderEntry[] = CATALOG.filter(isBorderEntry);

/** Icons only. */
export const ICONS: readonly IconEntry[] = CATALOG.filter(isIconEntry);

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
