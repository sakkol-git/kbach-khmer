import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ClientMessages } from "../../components/ClientMessages";
import { Pagination } from "../../components/Pagination";
import { PublicApiError } from "../../components/PublicApiError";
import { StateMessage } from "../../components/StateMessage";
import { buttonClass } from "../../components/ui";
import { isApiError, type ApiErrorCode } from "../../lib/api/client";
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

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalog");
  return { title: t("title"), description: t("description") };
}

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
  | { ok: true; page: PublicPage; all: number; approved: number }
  | { ok: false; code: ApiErrorCode; message: string };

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
    return isApiError(error)
      ? { ok: false, code: error.code, message: error.message }
      : { ok: false, code: "BAD_RESPONSE", message: String(error) };
  }
}

/**
 * The catalog shows what the server has published and nothing else. It renders
 * on every request from the API's public endpoint (never from studio records),
 * so a newly published asset appears without a rebuild. The list may be up to
 * two minutes old. The package's own studies are on the homepage and in the
 * docs.
 */
export default async function CatalogPage({
  searchParams,
}: {
  readonly searchParams: Promise<SearchParams>;
}) {
  const t = await getTranslations("catalog");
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
        {totalPages > 1 && !outsidePage
          ? t("resultsPage", { count: total, page: filters.page + 1, total: totalPages })
          : t("results", { count: total })}
      </p>
      <p>{t.rich("live", { link: (chunks) => <Link href="/docs#catalog">{chunks}</Link> })}</p>
    </>
  );
  return (
    <ClientMessages also={["catalog"]}>
      <div className="pb-16">
        <div className="container-page pt-8 sm:pt-12">
          <h1 className="text-title">{t("title")}</h1>
          <CatalogControls filters={filters} counts={counts} />
          {!published.ok && (
            <PublicApiError what="catalog" code={published.code} message={published.message} />
          )}
          {outsidePage && (
            <p className="py-10">
              {t.rich("outOfRange", { link: (chunks) => <Link href={pageHref(0)}>{chunks}</Link> })}
            </p>
          )}
          {published.ok && items.length === 0 && !outsidePage && (
            <StateMessage title={unfiltered ? t("empty.nothingTitle") : t("empty.noMatchTitle")}>
              <p>
                {unfiltered
                  ? t("empty.nothingText")
                  : filters.review === "approved"
                    ? t("empty.noVerified")
                    : t("empty.tryAnother")}
              </p>
              {unfiltered ? (
                <Link className={buttonClass("secondary")} href="/docs/studies">
                  {t("empty.studies")}
                </Link>
              ) : (
                <Link className={buttonClass("secondary")} href="/catalog">
                  {t("empty.showAll")}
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
          <Pagination
            page={filters.page}
            size={PAGE_SIZE}
            totalItems={total}
            totalPages={totalPages}
            unit="results"
            label={t("pages")}
            href={pageHref}
            className="container-page pt-8"
          />
        )}
      </div>
    </ClientMessages>
  );
}
