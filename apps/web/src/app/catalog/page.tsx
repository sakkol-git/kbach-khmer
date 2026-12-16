import type { Metadata } from "next";
import Link from "next/link";
import { AssetCard } from "../../components/AssetCard";
import { PublicApiError } from "../../components/PublicApiError";
import { CARD, LEAD, NOTICE, buttonClass, cx } from "../../components/ui";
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

  return (
    <div className="container-page pt-12 pb-20">
      <header className="max-w-2xl mb-8 grid gap-3">
        <h1>Catalog</h1>
        <p className={LEAD}>Search and preview assets, then open one to customize and export it.</p>
        <div className={NOTICE} role="note">
          <strong>Two kinds of content, neither culturally reviewed</strong>
          <span>
            <em>Published through the submission workflow</em>: artwork imported by a designer,
            approved in a visual and technical review and published by the local KhmerCanvas API.{" "}
            <em>Development fixtures</em>: geometric test patterns shipped with the package for
            checking the engine. <Link href="/docs#fixtures">Why fixtures?</Link>
          </span>
        </div>
      </header>

      <CatalogControls filters={filters} counts={counts} />

      <section className="mt-4 grid gap-4" aria-labelledby="published-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="published-title" className="text-xl">
            Published through the submission workflow
          </h2>
          {published.ok ? (
            <p className="text-sm text-fg-muted" role="status">
              {plural(publishedTotal, "asset", "assets")}
              {totalPages > 1 ? ` · page ${filters.page + 1} of ${totalPages}` : ""}
            </p>
          ) : null}
        </div>
        {!published.ok ? (
          <PublicApiError
            what="Published assets"
            detail={`${published.message} Development fixtures below are unaffected.`}
          />
        ) : publishedItems.length > 0 ? (
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-5 p-0">
            {publishedItems.map((entry) => (
              <AssetCard
                search={filtersToSearch(filters)}
                key={entry.id}
                entry={entry}
                heading="h3"
              />
            ))}
          </ul>
        ) : (
          <p className={cx(CARD, "px-5 py-6 text-sm text-fg-muted")}>
            {filters.review === "approved"
              ? "Workflow publications are not culturally reviewed, so none is listed as approved."
              : filters.page > 0 && apiTotal > 0
                ? "This page is past the last published asset."
                : apiTotal === 0 && filters.query === "" && filters.category === "all"
                  ? "Nothing has been published through the workflow yet."
                  : "No published asset matches your search."}
          </p>
        )}
        {published.ok && totalPages > 1 ? (
          <nav className="flex flex-wrap items-center gap-2" aria-label="Published asset pages">
            {filters.page > 0 ? (
              <Link
                className={buttonClass("secondary", "sm")}
                href={`/catalog${filtersToSearch({ ...filters, page: filters.page - 1 })}`}
                scroll={false}
              >
                ← Previous page
              </Link>
            ) : null}
            {filters.page + 1 < totalPages ? (
              <Link
                className={buttonClass("secondary", "sm")}
                href={`/catalog${filtersToSearch({ ...filters, page: filters.page + 1 })}`}
                scroll={false}
              >
                Next page →
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>

      <section className="mt-12 grid gap-4" aria-labelledby="fixtures-title">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="fixtures-title" className="text-xl">
            Development fixtures
          </h2>
          <p className="text-sm text-fg-muted">{plural(fixtures.length, "fixture", "fixtures")}</p>
        </div>
        {fixtures.length > 0 ? (
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-5 p-0">
            {fixtures.map((entry) => (
              <AssetCard
                search={filtersToSearch(filters)}
                key={entry.id}
                entry={entry}
                heading="h3"
              />
            ))}
          </ul>
        ) : (
          <p className={cx(CARD, "px-5 py-6 text-sm text-fg-muted")}>
            {filters.review === "approved"
              ? "No artwork has been approved yet; the fixtures are unreviewed test patterns."
              : "No fixture matches your search."}
          </p>
        )}
      </section>
    </div>
  );
}
