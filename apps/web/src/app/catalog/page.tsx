import { Label } from "../../components/LanguagePreview";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicApiError } from "../../components/PublicApiError";
import { buttonClass } from "../../components/ui";
import { isApiError } from "../../lib/api/client";
import { listPublicAssets, type PublicPage } from "../../lib/api/public";
import {
  CATALOG,
  CATEGORY_KIND,
  filterCatalog,
  filtersFromParams,
  filtersToSearch,
  listsFixtures,
  reviewCounts,
  withoutFixtureIds,
  type CatalogFilters,
} from "../../lib/catalog";
import { CatalogControls } from "./CatalogControls";
import { CatalogList } from "../../components/CatalogList";

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "Browse KhmerCanvas assets (first collection: Kbach Khmer): development fixtures and assets published through the submission workflow after a cultural review.",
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

type Published =
  { ok: true; page: PublicPage; all: number; approved: number } | { ok: false; message: string };

async function loadPublished(filters: CatalogFilters): Promise<Published> {
  try {
    const query = {
      q: filters.query.trim() || undefined,
      kind: filters.category === "all" ? undefined : CATEGORY_KIND[filters.category],
    };
    const [page, all, approved] = await Promise.all([
      listPublicAssets({
        ...query,
        culturalReview: filters.review === "all" ? undefined : filters.review,
        page: filters.page,
        size: PAGE_SIZE,
      }),
      // Totals for the review filter's options.
      listPublicAssets({ ...query, page: 0, size: 1 }),
      listPublicAssets({ ...query, culturalReview: "approved", page: 0, size: 1 }),
    ]);
    return { ok: true, page, all: all.totalItems, approved: approved.totalItems };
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

  // The API already applied the review filter to this page.
  const publishedItems = published.ok ? withoutFixtureIds(published.page.items) : [];
  const publishedTotal = published.ok ? published.page.totalItems : 0;
  const counts = published.ok
    ? {
        all: fixtureCounts.all + published.all,
        approved: fixtureCounts.approved + published.approved,
        "not-reviewed": fixtureCounts["not-reviewed"] + published.all - published.approved,
      }
    : null;
  const totalPages = published.ok ? published.page.totalPages : 0;

  const search = filtersToSearch(filters);
  // Without published pages to follow (API down), the fixtures are the whole list.
  const showFixtures = !published.ok || listsFixtures(filters.page, totalPages);
  const items = showFixtures ? [...publishedItems, ...fixtures] : publishedItems;
  const outsidePage = published.ok && filters.page > 0 && filters.page >= totalPages;
  const pageHref = (page: number) => `/catalog${filtersToSearch({ ...filters, page })}`;
  return (
    <div className="gallery pb-16">
      <div className="container-page pt-8 sm:pt-14">
        <h1 className="gallery-title">
          <Label id="Catalog" />
        </h1>
        <CatalogControls filters={filters} counts={counts} />
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-4 text-sm text-fg-muted">
          <p role="status">
            {published.ok
              ? plural(publishedTotal + fixtures.length, "result", "results")
              : plural(fixtures.length, "sample", "samples")}
            {totalPages > 1 && !outsidePage ? `, page ${filters.page + 1} of ${totalPages}` : ""}
          </p>
          <p>
            Samples are geometric tests, not reviewed Khmer artwork.{" "}
            <Link href="/docs#fixtures">About samples</Link>
          </p>
        </div>
        {!published.ok && <PublicApiError what="Published assets" detail={published.message} />}
        {outsidePage && (
          <p className="py-10">
            This page is out of range. <Link href={pageHref(0)}>Go to the first page</Link>
          </p>
        )}
        {items.length === 0 && !outsidePage && (
          <section className="grid justify-items-start gap-3 border-t border-border-subtle py-14">
            <h2>{published.ok ? "No matching assets" : "No matching samples"}</h2>
            <p className="text-fg-muted">
              {filters.review === "approved" && publishedTotal === 0
                ? "No culturally verified artwork is available yet."
                : "Try a shorter name in Khmer or English, or choose another category."}
            </p>
            <Link className={buttonClass("secondary", "lg")} href="/catalog">
              Show all assets
            </Link>
          </section>
        )}
      </div>
      <CatalogList entries={items} search={search} />
      {published.ok && totalPages > 1 && !outsidePage && (
        <nav
          className="container-page flex flex-wrap items-center gap-2 pt-8"
          aria-label="Published asset pages"
        >
          {filters.page > 0 ? (
            <Link className={buttonClass("secondary", "lg")} href={pageHref(filters.page - 1)}>
              Previous page
            </Link>
          ) : null}
          {filters.page + 1 < totalPages ? (
            <Link className={buttonClass("secondary", "lg")} href={pageHref(filters.page + 1)}>
              Next page
            </Link>
          ) : null}
        </nav>
      )}
    </div>
  );
}
