/**
 * The public catalog's view of the API: `GET /api/public/assets` and
 * `GET /api/public/assets/{id}` only. These endpoints return the published
 * revision and nothing else (no drafts, history, unaccepted claims or reviewer
 * comments), so visitor pages never see administrative records.
 *
 * Each asset definition is checked with the library's own validator before it
 * is rendered, exactly as an application using the package would.
 */
import {
  KbachKhmerError,
  validateBorderAsset,
  validateIconAsset,
  validateLoaderAsset,
  validatePatternAsset,
  type HorizontalBorderAsset,
  type IconAsset,
  type LoaderAsset,
  type RepeatingPatternAsset,
} from "kbach-khmer";
import type { CatalogEntry, PublicationInfo } from "../catalog";
import { RELEASED_ASSETS, type ReleasedAsset } from "../version";
import type { AssetKind } from "../workflow/model";
import { ApiError, apiUrl, decodeClaim, isApiError } from "./client";
import { API_BASE_URL, RECORDED_REVIEW } from "./config";

type Json = Record<string, unknown>;

function bad(what: string): never {
  throw new ApiError("BAD_RESPONSE", `The API returned an unexpected ${what}.`);
}

function text(value: unknown, what: string): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string") bad(what);
  return value;
}

/**
 * Turn one public response into a catalog entry. Throws `BAD_RESPONSE` when
 * the asset definition is not one the library accepts.
 */
export function publicEntry(
  value: unknown,
  releasedAssets: readonly ReleasedAsset[] = RELEASED_ASSETS,
): CatalogEntry {
  if (typeof value !== "object" || value === null) bad("public asset");
  const v = value as Json;
  const id = text(v.id, "asset id");
  const publication = (v.publication ?? {}) as Json;
  const review = (publication.workflowReview ?? {}) as Json;
  const info: PublicationInfo = {
    revision: text(v.revision, "revision"),
    publishedAt: text(v.publishedAt, "publication time"),
    record: text(publication.record, "publication record"),
    sourceSha256: text(publication.sourceSha256, "source checksum"),
    converter: text(publication.converter, "converter"),
    approvedAt: text(review.approvedAt, "approval time") || null,
    reviewScope: text(review.scope, "review scope"),
    culturallyReviewedOn:
      publication.culturalReview === RECORDED_REVIEW
        ? text(publication.culturallyReviewedOn, "cultural review date")
        : null,
  };
  // An import example is right only when the package has this exact revision.
  const release = releasedAssets.find((asset) => asset.id === id) ?? null;
  const packaged = release?.revision === info.revision ? release : null;
  const base = {
    id,
    nameKm: text(v.nameKm, "Khmer name") || null,
    nameEn: text(v.nameEn, "name") || id,
    summary: text(v.summary, "summary"),
    creator: text(v.creator, "creator"),
    source: text(v.source, "source") || null,
    reuseTerms: text(v.reuseTerms, "reuse terms") || null,
    // Accepted claims only. An API from before claims existed sends none.
    culturalClaims: Array.isArray(v.culturalClaims) ? v.culturalClaims.map(decodeClaim) : [],
    importPath: packaged?.importPath ?? null,
    exportName: packaged?.exportName ?? null,
    publication: info,
    release: release && { revision: release.revision, since: release.since },
  };
  try {
    if (v.kind === "icon") {
      const asset: IconAsset = validateIconAsset(v.asset);
      if (asset.id !== id) bad("asset definition (ID mismatch)");
      return {
        ...base,
        kind: "icon",
        category: "icon",
        asset,
        // A neutral placeholder for code examples; never an invented label.
        exampleAction: asset.purpose === "functional" ? "Action name" : null,
      };
    }
    if (v.kind === "horizontal-border") {
      const asset: HorizontalBorderAsset = validateBorderAsset(v.asset);
      if (asset.id !== id) bad("asset definition (ID mismatch)");
      return { ...base, kind: "border", category: "border", asset };
    }
    if (v.kind === "repeating-pattern") {
      const asset: RepeatingPatternAsset = validatePatternAsset(v.asset);
      if (asset.id !== id) bad("asset definition (ID mismatch)");
      return { ...base, kind: "pattern", category: "pattern", asset };
    }
    if (v.kind === "loader") {
      const asset: LoaderAsset = validateLoaderAsset(v.asset);
      if (asset.id !== id) bad("asset definition (ID mismatch)");
      return { ...base, kind: "loader", category: "loader", asset };
    }
  } catch (error) {
    if (error instanceof KbachKhmerError) {
      throw new ApiError(
        "BAD_RESPONSE",
        `Published asset ${id} was refused by the library: ${error.message}.`,
      );
    }
    throw error;
  }
  return bad("asset kind");
}

export interface PublicQuery {
  readonly q?: string | undefined;
  readonly kind?: AssetKind | undefined;
  /** "approved" means any recorded approval, whatever the API calls it. */
  readonly culturalReview?: "approved" | "not-reviewed" | undefined;
  readonly page?: number | undefined;
  readonly size?: number | undefined;
}

export interface PublicPage {
  readonly items: readonly CatalogEntry[];
  readonly page: number;
  readonly size: number;
  readonly totalItems: number;
  readonly totalPages: number;
  /** Set when nothing matched: a search that finds something, close to what was asked. */
  readonly closestSearch: string | null;
}

/** Seconds the website keeps a list before it asks the API for a new one. */
const KEEP_LIST = 60;

/** Seconds after which a kept list is too old to show. */
const OLDEST_LIST = 120;

/**
 * Next.js answers with a kept list once more after `KEEP_LIST`, however old it
 * is, and renews it for the next visitor. After a quiet night that would show
 * last night's catalog, so the age is checked here.
 */
function isTooOld(response: Response): boolean {
  const answeredAt = Date.parse(response.headers.get("date") ?? "");
  return !(Date.now() - answeredAt <= OLDEST_LIST * 1000);
}

/** How long a visitor waits for the server before the page says it does not answer, in milliseconds. */
const LONGEST_WAIT = 10_000;

async function getJson(
  url: string,
  { signal, keep = false }: { signal?: AbortSignal | undefined; keep?: boolean } = {},
): Promise<{ status: number; body: unknown }> {
  const limit = AbortSignal.timeout(LONGEST_WAIT);
  const options: RequestInit = {
    credentials: "omit",
    headers: { Accept: "application/json" },
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
  };
  let response: Response | null = null;
  try {
    if (keep) {
      response = await fetch(url, { ...options, next: { revalidate: KEEP_LIST } });
      if (response.ok && isTooOld(response)) response = null;
    }
    response ??= await fetch(url, { ...options, cache: "no-store" });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(
      "UNAVAILABLE",
      `The KhmerCanvas API at ${API_BASE_URL} could not be reached.`,
    );
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    if (limit.aborted)
      throw new ApiError("UNAVAILABLE", "The API stopped in the middle of its answer.");
    body = null;
  }
  return { status: response.status, body };
}

function failure(status: number, body: unknown): ApiError {
  const message =
    typeof body === "object" && body !== null && typeof (body as Json).message === "string"
      ? ((body as Json).message as string)
      : `The API answered HTTP ${status}.`;
  if (status >= 500) return new ApiError("UNAVAILABLE", message, { status });
  if (status === 422) return new ApiError("VALIDATION", message, { status });
  return new ApiError("BAD_REQUEST", message, { status });
}

/**
 * One page of published assets, sorted by ID on the server. The website keeps
 * it for a minute, so a change in the catalog can take up to two to show.
 */
export async function listPublicAssets(
  query: PublicQuery,
  signal?: AbortSignal,
): Promise<PublicPage> {
  const { status, body } = await getJson(
    apiUrl(API_BASE_URL, "/api/public/assets", {
      q: query.q,
      kind: query.kind,
      culturalReview: query.culturalReview === "approved" ? RECORDED_REVIEW : query.culturalReview,
      page: query.page,
      size: query.size,
    }),
    { signal, keep: true },
  );
  if (status !== 200) throw failure(status, body);
  if (typeof body !== "object" || body === null || !Array.isArray((body as Json).items)) {
    bad("public asset list");
  }
  const v = body as Json;
  const number = (value: unknown) => (typeof value === "number" ? value : bad("page"));
  return {
    items: (v.items as unknown[]).map((item) => publicEntry(item)),
    page: number(v.page),
    size: number(v.size),
    totalItems: number(v.totalItems),
    totalPages: number(v.totalPages),
    // An API from before this field sends none.
    closestSearch: text(v.closestSearch, "closest search") || null,
  };
}

/** Public address of one published asset, for code examples. */
export function publicAssetUrl(id: string): string {
  return apiUrl(API_BASE_URL, `/api/public/assets/${encodeURIComponent(id)}`);
}

/** The published asset, or `null` when the API knows no published asset with this ID. */
export async function getPublicAsset(id: string): Promise<CatalogEntry | null> {
  const { status, body } = await getJson(publicAssetUrl(id));
  if (status === 404) return null;
  if (status !== 200) throw failure(status, body);
  return publicEntry(body);
}

/** What a public page may say about a failed request. An unexpected error keeps its own text out. */
export function publicFailure(error: unknown): Pick<ApiError, "code" | "message"> {
  return isApiError(error)
    ? { code: error.code, message: error.message }
    : { code: "BAD_RESPONSE", message: "The API answered unexpectedly." };
}
