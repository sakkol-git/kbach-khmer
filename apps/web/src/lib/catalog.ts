/**
 * Catalog records for the website.
 *
 * Every entry pairs a library asset definition (rendering data) with the
 * documentation record described in document 06. Entries have two sources, and
 * the site always says which one an entry comes from:
 * - assets published through the submission workflow, read from the API's
 *   public endpoints (`lib/api/public.ts`). Their workflow approval is a
 *   visual and technical check, not a cultural review.
 * - the npm package's AI-drawn studies (`lib/study-entries.ts`), which no
 *   specialist has reviewed.
 *
 * Entries are a discriminated union on `kind`: a border repeats along a line
 * and is rendered with `renderBorder`; an icon is one square drawing rendered
 * with `renderIcon`; a pattern repeats both ways and is rendered with
 * `renderPattern`; a loader is a drawing that moves, rendered with
 * `renderLoader`. Code that needs the asset geometry checks `kind` first.
 */
import type {
  HorizontalBorderAsset,
  IconAsset,
  LoaderAsset,
  RepeatingPatternAsset,
} from "kbach-khmer";
import type { Locale } from "../i18n/config";
import { DEMO_SITE } from "./api/config";
import type { CulturalClaim } from "./claims";
import type { AssetKind } from "./workflow/model";

export type CategoryId = "border" | "pattern" | "icon" | "loader";

export const CATEGORIES: readonly CategoryId[] = ["border", "pattern", "icon", "loader"];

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

/** The same as a key of the `catalog` messages. */
export const REVIEWED_KEY = DEMO_SITE ? "review.demo" : "review.verified";

interface EntryBase {
  /** Stable asset identifier, also the URL segment. */
  readonly id: string;
  /** Reviewed Khmer display name. `null` until reviewed. */
  readonly nameKm: string | null;
  /** English display name. */
  readonly nameEn: string;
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
  /**
   * Set for an asset published through the submission workflow and served by
   * the API; `null` for package assets.
   */
  readonly publication: PublicationInfo | null;
  /**
   * The revision of this published asset in the package, which can be older
   * than the one shown; `null` when no revision was released, and for studies.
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

/** A pattern: one repeat unit that fills an area, sideways and downwards. */
export interface PatternEntry extends EntryBase {
  readonly kind: "pattern";
  readonly category: "pattern";
  readonly asset: RepeatingPatternAsset;
}

/** An icon: one square drawing at a chosen size. */
export interface IconEntry extends EntryBase {
  readonly kind: "icon";
  readonly category: "icon";
  readonly asset: IconAsset;
  /**
   * Placeholder action word for code examples, e.g. "Open". `null` for a
   * decorative icon, which should not stand alone in a control.
   */
  readonly exampleAction: string | null;
}

/** A loading animation: one drawing whose parts move. */
export interface LoaderEntry extends EntryBase {
  readonly kind: "loader";
  readonly category: "loader";
  readonly asset: LoaderAsset;
}

export type CatalogEntry = BorderEntry | PatternEntry | IconEntry | LoaderEntry;

/** How a submitted piece says in its English name that it is a study. */
const STUDY_MARK = / \(study\)$/i;

/** The English name without its mark. The page says what a study is in words, where it is read once. */
export const plainName = (nameEn: string): string => nameEn.replace(STUDY_MARK, "");

/** A study an AI drew: from the package, or published with that mark and creator. */
export function isAiStudy(entry: CatalogEntry): boolean {
  return isPackageStudy(entry) || (STUDY_MARK.test(entry.nameEn) && /\(AI\)/.test(entry.creator));
}

/** Whether no specialist has reviewed a piece. A review on a demo site is a test, so it does not count. */
export function isUnreviewed(entry: CatalogEntry): boolean {
  return DEMO_SITE || !isCulturallyReviewed(entry);
}

/**
 * Whether one notice can speak for all these pieces, so their cards stay quiet.
 * As soon as one of them is something else, every card says what it is.
 */
export function shareStudyNotice(entries: readonly CatalogEntry[]): boolean {
  return entries.length > 0 && entries.every((entry) => isAiStudy(entry) && isUnreviewed(entry));
}

/**
 * The name to show first in one language. A piece without a reviewed Khmer
 * name keeps its English one, marked as English.
 */
export function displayName(
  entry: Pick<EntryBase, "nameKm" | "nameEn">,
  locale: Locale,
): { readonly name: string; readonly lang: Locale } {
  return locale === "km" && entry.nameKm
    ? { name: entry.nameKm, lang: "km" }
    : { name: plainName(entry.nameEn), lang: "en" };
}

/** An entry the npm package exports, so an import example exists for it. */
export type Exported<T extends CatalogEntry> = T & {
  readonly importPath: string;
  readonly exportName: string;
};

export function hasPackageExport<T extends CatalogEntry>(entry: T): entry is Exported<T> {
  return entry.importPath !== null && entry.exportName !== null;
}

/** An unreviewed AI-drawn study taken from the package, not from the catalog server. */
export function isPackageStudy(entry: CatalogEntry): boolean {
  return entry.importPath?.startsWith("kbach-khmer/studies/") ?? false;
}

export function isBorderEntry(entry: CatalogEntry): entry is BorderEntry {
  return entry.kind === "border";
}

export function isPatternEntry(entry: CatalogEntry): entry is PatternEntry {
  return entry.kind === "pattern";
}

export function isIconEntry(entry: CatalogEntry): entry is IconEntry {
  return entry.kind === "icon";
}

export function isLoaderEntry(entry: CatalogEntry): entry is LoaderEntry {
  return entry.kind === "loader";
}

/** Names a piece's artwork on every page, so moving between pages carries it along. */
export const artTransition = (id: string): string => `art-${id}`;

/** The API's asset kind for a catalog category. */
export const CATEGORY_KIND: Record<CategoryId, AssetKind> = {
  border: "horizontal-border",
  pattern: "repeating-pattern",
  icon: "icon",
  loader: "loader",
};

export interface CatalogFilters {
  readonly query: string;
  readonly category: CategoryId | "all";
  readonly review: ReviewFilter;
  /** Catalog page, from 0. */
  readonly page: number;
}

export const DEFAULT_FILTERS: CatalogFilters = {
  query: "",
  category: "all",
  review: "all",
  page: 0,
};

/** Read filters from URL search parameters, ignoring unknown values. */
export function filtersFromParams(params: { get(name: string): string | null }): CatalogFilters {
  const category = params.get("category");
  const review = params.get("review");
  const page = Number(params.get("page") ?? "1");
  return {
    query: (params.get("q") ?? "").slice(0, 100),
    category: CATEGORIES.some((id) => id === category) ? (category as CategoryId) : "all",
    review: review === "approved" || review === "not-reviewed" ? review : "all",
    // The URL counts pages from 1; the API from 0.
    page: Number.isInteger(page) && page >= 1 && page <= 10000 ? page - 1 : 0,
  };
}

/** Words people use for a category, beside its pieces' names. English ones without a final "s". */
export const CATEGORY_WORDS: Record<CategoryId, readonly string[]> = {
  border: ["border", "divider", "frame", "ស៊ុម"],
  pattern: ["pattern", "background", "texture", "ក្បាច់ផ្ទៃ"],
  icon: ["icon", "រូបតំណាង"],
  loader: ["loader", "loading", "spinner", "ចលនាកំពុងផ្ទុក"],
};

/**
 * The category a search asks for, and the rest of the search: "lotus icons" is
 * "lotus" among the icons. Khmer has no spaces between words, and the category
 * comes first.
 */
export function categoryInSearch(
  query: string,
): { readonly category: CategoryId; readonly query: string } | null {
  const words = query
    .normalize("NFC")
    .toLowerCase()
    .split(/[\s\u200b]+/)
    .filter(Boolean);
  for (const category of CATEGORIES) {
    const names = CATEGORY_WORDS[category];
    const rest = words.map((word) => {
      if (names.includes(word.replace(/s$/, ""))) return "";
      const start = names.find((name) => /\p{Script=Khmer}/u.test(name) && word.startsWith(name));
      return word.slice(start?.length ?? 0);
    });
    if (rest.some((word, index) => word !== words[index])) {
      return { category, query: rest.filter(Boolean).join(" ") };
    }
  }
  return null;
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
