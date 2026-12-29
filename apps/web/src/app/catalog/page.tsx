import { Label } from "../../components/LanguagePreview";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicApiError } from "../../components/PublicApiError";
import { StateMessage } from "../../components/StateMessage";
import { buttonClass } from "../../components/ui";
import { isApiError } from "../../lib/api/client";
import { listPublicAssets, type PublicPage } from "../../lib/api/public";
import {
  CATEGORY_KIND,
  filtersFromParams,
  filtersToSearch,
  withoutFixtureIds,
  type CatalogFilters,
} from "../../lib/catalog";
import { CatalogControls } from "./CatalogControls";
import { CatalogList } from "../../components/CatalogList";
import { Wall } from "../../components/Wall";

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "Browse KhmerCanvas assets (first collection: Kbach Khmer), published through the submission workflow after a cultural review.",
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
 * The catalog shows what the server has published and nothing else. It renders
 * on every request from the API's public endpoint (never from studio records),
 * so a newly published asset appears without a rebuild. The package's own
 * samples are on the homepage and in the docs.
 */
export default async function CatalogPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const filters = filtersFromParams(toParams(await searchParams));
  const published = await loadPublished(filters);

  // The API already applied the review filter to this page.
  const items = published.ok ? withoutFixtureIds(published.page.items) : [];
  const total = published.ok ? published.page.totalItems : 0;
  const counts = published.ok
    ? {
        all: published.all,
        approved: published.approved,
        "not-reviewed": published.all - published.approved,
      }
    : null;
  const totalPages = published.ok ? published.page.totalPages : 0;

  const search = filtersToSearch(filters);
  const unfiltered = published.ok && filtersToSearch({ ...filters, page: 0 }) === "";
  const outsidePage = published.ok && filters.page > 0 && filters.page >= totalPages;
  const pageHref = (page: number) => `/catalog${filtersToSearch({ ...filters, page })}`;
  const summary = (
    <>
      <p role="status">
        {plural(total, "result", "results")}
        {totalPages > 1 && !outsidePage ? `, page ${filters.page + 1} of ${totalPages}` : ""}
      </p>
      <p>
        Live from the catalog server. <Link href="/docs#catalog">Use a piece with the package</Link>
      </p>
    </>
  );
  return (
    <div className="pb-16">
      <div className="container-page pt-8 sm:pt-12">
        <h1 className="text-title">
          <Label id="Catalog" />
        </h1>
        <CatalogControls filters={filters} counts={counts} />
        {!published.ok && <PublicApiError what="The catalog" detail={published.message} />}
        {outsidePage && (
          <p className="py-10">
            This page is out of range. <Link href={pageHref(0)}>Go to the first page</Link>
          </p>
        )}
        {published.ok && items.length === 0 && !outsidePage && (
          <StateMessage title={unfiltered ? "Nothing published yet" : "No matching assets"}>
            <p>
              {unfiltered
                ? "Pieces appear here when the server publishes them. The package includes samples you can try now."
                : filters.review === "approved"
                  ? "No culturally verified artwork matches."
                  : "Try a shorter name in Khmer or English, or choose another category."}
            </p>
            {unfiltered ? (
              <Link className={buttonClass("secondary")} href="/docs/reference#fixtures">
                See the samples
              </Link>
            ) : (
              <Link className={buttonClass("secondary")} href="/catalog">
                Show all assets
              </Link>
            )}
          </StateMessage>
        )}
      </div>
      {items.length > 0 && (
        <Wall summary={summary}>
          <CatalogList entries={items} search={search} />
        </Wall>
      )}
      {published.ok && totalPages > 1 && !outsidePage && (
        <nav
          className="container-page flex flex-wrap items-center gap-2 pt-8"
          aria-label="Published asset pages"
        >
          {filters.page > 0 ? (
            <Link className={buttonClass("secondary")} href={pageHref(filters.page - 1)}>
              Previous page
            </Link>
          ) : null}
          {filters.page + 1 < totalPages ? (
            <Link className={buttonClass("secondary")} href={pageHref(filters.page + 1)}>
              Next page
            </Link>
          ) : null}
        </nav>
      )}
    </div>
  );
}
