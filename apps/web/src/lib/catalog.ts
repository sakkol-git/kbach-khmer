/**
 * Catalog records for the website.
 *
 * Every entry pairs a library asset definition (rendering data) with the
 * documentation record described in document 06. Two sources feed the public
 * catalog, and the site always says which one an entry comes from:
 * - the library's development fixtures, a static list in this file. None of
 *   them is Khmer artwork, so their Khmer name, source and cultural claims
 *   are deliberately empty.
 * - assets published through the submission workflow, read from the API's
 *   public endpoints (`lib/api/public.ts`). Their workflow approval is a
 *   visual and technical check, not a cultural review.
 *
 * Fixture IDs start with `dev-`, which the API refuses for new submissions,
 * so the two never share a URL. Should an older record collide anyway, the
 * package fixture wins (see `withoutFixtureIds`).
 *
 * Entries are a discriminated union on `kind`: a border repeats along a line
 * and is rendered with `renderBorder`; an icon is one square drawing rendered
 * with `renderIcon`. Code that needs the asset geometry checks `kind` first.
 */
import type { HorizontalBorderAsset, IconAsset, IconPurpose } from "kbach-khmer";
import { DEMO_SITE } from "./api/config";
import type { CulturalClaim } from "./claims";
import { devBook } from "kbach-khmer/fixtures/dev-book";
import { devDoorway } from "kbach-khmer/fixtures/dev-doorway";
import { devCurvedBorder } from "kbach-khmer/fixtures/dev-curved-border";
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

/**
 * Whether a cultural approval is recorded: in the definition for assets of a
 * package release, beside it for assets the API publishes.
 */
export function isCulturallyReviewed(entry: CatalogEntry): boolean {
  return entry.asset.review.status === "approved" || !!entry.publication?.culturallyReviewedOn;
}

/**
 * What the site says about a recorded cultural approval. On a demo site anyone
 * with the code can record one, so it is never called a verification.
 */
export const REVIEWED_TEXT = DEMO_SITE ? "Test review only" : "Culturally verified";

function reviewOf(entry: CatalogEntry): Exclude<ReviewFilter, "all"> {
  return isCulturallyReviewed(entry) ? "approved" : "not-reviewed";
}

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
  /** Sourced cultural statements that a cultural reviewer accepted. */
  readonly culturalClaims: readonly CulturalClaim[];
  /**
   * Package subpath and export name a developer imports, or `null` when the
   * package does not contain this exact revision.
   */
  readonly importPath: string | null;
  readonly exportName: string | null;
  readonly isDevelopmentFixture: boolean;
  /**
   * Set for an asset published through the submission workflow and served by
   * the API; `null` for package assets.
   */
  readonly publication: PublicationInfo | null;
  /**
   * The revision of this published asset in the package, which can be older
   * than the one shown; `null` when no revision was released, and for fixtures.
   */
  readonly release: PackageRelease | null;
}

/** One asset of the package release manifest. */
export interface PackageRelease {
  readonly revision: string;
  /** The first package version with this revision. */
  readonly since: string;
}

/** Evidence for an API publication, as the public endpoint returns it. */
export interface PublicationInfo {
  /** Published revision, e.g. "r2". */
  readonly revision: string;
  readonly publishedAt: string;
  /** Publication record, e.g. "gate-icon/r2". */
  readonly record: string;
  readonly sourceSha256: string;
  readonly converter: string;
  /** When the workflow review approved this revision, if recorded. */
  readonly approvedAt: string | null;
  /** What the workflow review covered, in the API's words. */
  readonly reviewScope: string;
  /** Date of the recorded cultural approval, or `null` without one. */
  readonly culturallyReviewedOn: string | null;
}

/** A border: one repeat unit tiled along a line. */
export interface BorderEntry extends EntryBase {
  readonly kind: "border";
  readonly category: "border";
  readonly asset: HorizontalBorderAsset;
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

/** An entry the npm package exports, so an import example exists for it. */
export type Exported<T extends CatalogEntry> = T & {
  readonly importPath: string;
  readonly exportName: string;
};

export function hasPackageExport<T extends CatalogEntry>(entry: T): entry is Exported<T> {
  return entry.importPath !== null && entry.exportName !== null;
}

export function isBorderEntry(entry: CatalogEntry): entry is BorderEntry {
  return entry.kind === "border";
}

export function isIconEntry(entry: CatalogEntry): entry is IconEntry {
  return entry.kind === "icon";
}

/** Names a piece's artwork on every page, so moving between pages carries it along. */
export const artTransition = (id: string): string => `art-${id}`;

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
    reuseTerms: "MIT License, as part of the kbach-khmer library.",
    culturalClaims: [],
    importPath: `kbach-khmer/fixtures/${asset.id}`,
    exportName: text.exportName,
    isDevelopmentFixture: true,
    publication: null,
    release: null,
  } as const;
}

function borderFixture(asset: HorizontalBorderAsset, text: FixtureText): Exported<BorderEntry> {
  return { ...fixtureRecord(asset, text), kind: "border", category: "border", asset };
}

function iconFixture(
  asset: IconAsset,
  text: FixtureText & { intendedUse: string; exampleAction: string | null },
): Exported<IconEntry> {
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

/** The package fixtures. Each has a package export. */
export const CATALOG: readonly Exported<CatalogEntry>[] = [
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
      "Alternating large and small dots between two thin rules. Useful for checking circles and fine detail.",
    aliases: ["dots", "dotted", "fixture"],
  }),
  borderFixture(devCurvedBorder, {
    exportName: "devCurvedBorder",
    nameEn: "Curved test border",
    summary:
      "An open oval above a wavy band. Useful for checking curves, a cut-out and a smooth join between tiles.",
    aliases: ["curve", "curved", "wave", "oval", "fixture"],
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

/**
 * Published entries whose ID is not also a package fixture's. A fixture and a
 * published asset never share an ID in practice (the API reserves `dev-`); if
 * they did, the fixture keeps its URL and the published entry is left out.
 */
export function withoutFixtureIds<T extends { readonly id: string }>(entries: readonly T[]): T[] {
  const taken = new Set(CATALOG.map((entry) => entry.id));
  return entries.filter((entry) => !taken.has(entry.id));
}

/**
 * Whether a catalog page lists the package fixtures. They follow the last
 * published asset, so paging through the catalog shows each of them once.
 * `publishedPages` is 0 when nothing published matches.
 */
export function listsFixtures(page: number, publishedPages: number): boolean {
  return page === Math.max(publishedPages, 1) - 1;
}

/** The API's asset kind for a catalog category. */
export const CATEGORY_KIND: Record<CategoryId, "icon" | "horizontal-border"> = {
  border: "horizontal-border",
  icon: "icon",
};

/** Borders only, e.g. for the homepage border demo. */
export const BORDERS: readonly Exported<BorderEntry>[] = CATALOG.filter(
  (entry): entry is Exported<BorderEntry> => isBorderEntry(entry),
);

/** Icons only. */
export const ICONS: readonly Exported<IconEntry>[] = CATALOG.filter(
  (entry): entry is Exported<IconEntry> => isIconEntry(entry),
);

/** The package fixture with this ID. */
export function findEntry(id: string): Exported<CatalogEntry> | undefined {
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
  /** Catalog page, from 0. Published assets are paged; fixtures follow the last of them. */
  readonly page: number;
}

export const DEFAULT_FILTERS: CatalogFilters = {
  query: "",
  category: "all",
  review: "all",
  page: 0,
};

/** Entries matching the search text (Khmer or English names, aliases, id) and filters. */
export function filterCatalog(
  entries: readonly CatalogEntry[],
  filters: CatalogFilters,
): CatalogEntry[] {
  const query = normalizeQuery(filters.query);
  return entries.filter((entry) => {
    if (filters.category !== "all" && entry.category !== filters.category) return false;
    if (filters.review !== "all" && reviewOf(entry) !== filters.review) return false;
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
  const page = Number(params.get("page") ?? "1");
  return {
    query: (params.get("q") ?? "").slice(0, 100),
    category: CATEGORIES.some((c) => c.id === category) ? (category as CategoryId) : "all",
    review: review === "approved" || review === "not-reviewed" ? review : "all",
    // The URL counts pages from 1; the API from 0.
    page: Number.isInteger(page) && page >= 1 && page <= 10000 ? page - 1 : 0,
  };
}

/** Query string for the filters; default values are left out. */
export function filtersToSearch(filters: CatalogFilters): string {
  const params = new URLSearchParams();
  if (filters.query.trim() !== "") params.set("q", filters.query.trim());
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.review !== "all") params.set("review", filters.review);
  if (filters.page > 0) params.set("page", String(filters.page + 1));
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
    matching.filter((entry) => reviewOf(entry) === status).length;
  return {
    all: matching.length,
    approved: count("approved"),
    "not-reviewed": count("not-reviewed"),
  };
}
