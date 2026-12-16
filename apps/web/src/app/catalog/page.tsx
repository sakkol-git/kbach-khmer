import { Label } from "../../components/LanguagePreview";
import type { Metadata } from "next";
import Link from "next/link";
import { AssetCard } from "../../components/AssetCard";
import { PublicApiError } from "../../components/PublicApiError";
import { CARD, buttonClass, cx } from "../../components/ui";
import { isApiError } from "../../lib/api/client";
import { listPublicAssets, type PublicPage } from "../../lib/api/public";
import {
  CATALOG,
  CATEGORY_KIND,
  filterCatalog,
  filtersFromParams,
  filtersToSearch,
  reviewCounts,
  withoutFixtureIds,
  type CatalogFilters,
} from "../../lib/catalog";
import { CatalogControls } from "./CatalogControls";

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "Browse KhmerCanvas assets (first collection: Kbach Khmer): development fixtures and assets published through the local submission workflow. Nothing is culturally reviewed yet.",
};

/** Published assets per page. */
const PAGE_SIZE = 24;

type SearchParams = Record<string, string | string[] | undefined>;

function toParams(raw: SearchParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) params.set(key, first);
  }
  return params;
}

type Published = { ok: true; page: PublicPage } | { ok: false; message: string };

async function loadPublished(filters: CatalogFilters): Promise<Published> {
  try {
    const page = await listPublicAssets({
      q: filters.query.trim() || undefined,
      kind: filters.category === "all" ? undefined : CATEGORY_KIND[filters.category],
      page: filters.page,
      size: PAGE_SIZE,
    });
    return { ok: true, page };
  } catch (error) {
    return {
      ok: false,
      message: isApiError(error) ? error.message : "The API answered unexpectedly.",
    };
  }
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * The catalog renders on every request: fixtures come from the package,
 * published assets from the API's public endpoint (never from studio
 * records), so a newly published asset appears without a rebuild.
 */
export default async function CatalogPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const filters = filtersFromParams(toParams(await searchParams));
  const published = await loadPublished(filters);
  const fixtures = filterCatalog(CATALOG, filters);
  const fixtureCounts = reviewCounts(CATALOG, filters);

  // Workflow publications are never culturally reviewed, so they only ever
  // count as "not reviewed"; the status filter is applied to the page as well.
  const publishedItems = published.ok
    ? withoutFixtureIds(published.page.items).filter(
        (entry) => filters.review === "all" || entry.asset.review.status === filters.review,
      )
    : [];
  const publishedTotal =
    published.ok && filters.review !== "approved" ? published.page.totalItems : 0;
  const apiTotal = published.ok ? published.page.totalItems : 0;
  const counts = published.ok
    ? {
        all: fixtureCounts.all + apiTotal,
        approved: fixtureCounts.approved,
        "not-reviewed": fixtureCounts["not-reviewed"] + apiTotal,
      }
    : null;
  const totalPages = published.ok ? published.page.totalPages : 0;

  const search = filtersToSearch(filters);
  const items = [...publishedItems, ...fixtures];
  const outsidePage = published.ok && filters.page > 0 && filters.page >= totalPages;
  return (
    <div className="container-page pt-6 pb-16 sm:pt-10">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h1 className="display-type">
          <Label id="Explore assets" />
        </h1>
        <Link className="text-sm" href="/docs#fixtures">
          About samples ↗
        </Link>
      </header>
      <CatalogControls filters={filters} counts={counts} />
      <div className="mt-5 mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted">
        <p role="status">
          {published.ok
            ? plural(publishedTotal + fixtures.length, "result", "results")
            : plural(fixtures.length, "sample", "samples")}
          {totalPages > 1 && filters.review !== "approved" && !outsidePage
            ? ` · Page ${filters.page + 1} of ${totalPages}`
            : ""}
        </p>
        <span>Samples are geometric tests. Cultural review is pending.</span>
      </div>
      {!published.ok && <PublicApiError what="Published assets" detail={published.message} />}
      {outsidePage && (
        <p className="mb-4">
          This page is out of range.{" "}
          <Link href={`/catalog${filtersToSearch({ ...filters, page: 0 })}`}>
            Go to the first page
          </Link>
        </p>
      )}
      {items.length ? (
        <ul className="asset-grid">
          {items.map((entry) => (
            <AssetCard key={entry.id} entry={entry} search={search} />
          ))}
        </ul>
      ) : (
        !outsidePage && (
          <section className={cx(CARD, "grid justify-items-center gap-3 px-5 py-10 text-center")}>
            <h2>{published.ok ? "No matching assets" : "No matching samples"}</h2>
            <p>
              {filters.review === "approved"
                ? "No culturally verified artwork is available yet."
                : "Try a shorter name in Khmer or English, or choose another category."}
            </p>
            <Link className={buttonClass()} href="/catalog">
              Show all assets
            </Link>
          </section>
        )
      )}
      {published.ok && totalPages > 1 && !outsidePage && filters.review !== "approved" && (
        <div className="mt-6">
          <nav className="flex flex-wrap items-center gap-2" aria-label="Published asset pages">
            {filters.page > 0 ? (
              <Link
                className={buttonClass("secondary", "sm")}
                href={`/catalog${filtersToSearch({ ...filters, page: filters.page - 1 })}`}
              >
                ← Previous page
              </Link>
            ) : null}
            {filters.page + 1 < totalPages ? (
              <Link
                className={buttonClass("secondary", "sm")}
                href={`/catalog${filtersToSearch({ ...filters, page: filters.page + 1 })}`}
              >
                Next page →
              </Link>
            ) : null}
          </nav>
        </div>
      )}
    </div>
  );
}
