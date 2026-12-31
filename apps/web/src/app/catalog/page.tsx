import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "../../components/Link";
import { ClientMessages } from "../../components/ClientMessages";
import { Pagination } from "../../components/Pagination";
import { PublicApiError } from "../../components/PublicApiError";
import { StateMessage } from "../../components/StateMessage";
import { buttonClass } from "../../components/ui";
import type { ApiErrorCode } from "../../lib/api/client";
import { DEMO_SITE } from "../../lib/api/config";
import { listPublicAssets, publicFailure, type PublicPage } from "../../lib/api/public";
import {
  CATEGORIES,
  categoryInSearch,
  CATEGORY_KIND,
  filtersFromParams,
  filtersToSearch,
  isLoaderEntry,
  shareStudyNotice,
  type CatalogFilters,
  type CategoryId,
} from "../../lib/catalog";
import { CatalogFrame } from "./CatalogFrame";
import { CatalogList } from "../../components/CatalogList";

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

/** The title names the search and the category, so that tabs, bookmarks and shared links differ. */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const t = await getTranslations("catalog");
  const { query, category } = filtersFromParams(toParams(await searchParams));
  const parts = [query.trim(), category !== "all" && t(`category.${category}`), t("title")];
  return { title: parts.filter(Boolean).join(" · "), description: t("description") };
}

type Published =
  | {
      ok: true;
      page: PublicPage;
      all: number;
      approved: number;
      /** Matches in every category, when the search looks in one of them. */
      everywhere: number;
      meant: string | null;
      /** The category a word of the search names, and the rest of the search. */
      within: ReturnType<typeof categoryInSearch>;
    }
  | { ok: false; code: ApiErrorCode; message: string };

/**
 * One page of matches. A search with a typing mistake finds nothing, so the
 * closest one the server knows is shown instead; `meant` says which. The
 * server searches names, so "lotus icon" is looked up as "lotus" in the icons
 * too, and shown that way when it finds more.
 */
async function loadPublished(filters: CatalogFilters): Promise<Published> {
  try {
    const culturalReview = filters.review === "all" ? undefined : filters.review;
    const query = {
      q: filters.query.trim() || undefined,
      kind: filters.category === "all" ? undefined : CATEGORY_KIND[filters.category],
    };
    const asked = categoryInSearch(filters.query);
    const within =
      filters.category === "all" || filters.category === asked?.category ? asked : null;
    const [page, all, approved, everywhere, inCategory] = await Promise.all([
      listPublicAssets({
        ...query,
        culturalReview,
        page: filters.page,
        size: PAGE_SIZE,
      }),
      // Totals for the review filter's options.
      listPublicAssets({ ...query, page: 0, size: 1 }),
      listPublicAssets({ ...query, culturalReview: "approved", page: 0, size: 1 }),
      query.q && query.kind
        ? listPublicAssets({ q: query.q, culturalReview, page: 0, size: 1 })
        : null,
      within ? loadPublished({ ...filters, ...within }) : null,
    ]);
    if (within && inCategory?.ok && inCategory.page.totalItems > page.totalItems) {
      return {
        ...inCategory,
        everywhere: 0,
        within: { ...within, query: inCategory.meant ?? within.query },
        meant: null,
      };
    }
    if (page.totalItems === 0 && page.closestSearch) {
      const found = await loadPublished({ ...filters, query: page.closestSearch });
      if (found.ok && found.page.totalItems > 0) return { ...found, meant: page.closestSearch };
    }
    return {
      ok: true,
      page,
      all: all.totalItems,
      approved: approved.totalItems,
      everywhere: everywhere?.totalItems ?? 0,
      meant: null,
      within: null,
    };
  } catch (error) {
    return { ok: false, ...publicFailure(error) };
  }
}

/**
 * The categories with something published in them, whatever the search. A
 * category the server did not answer for stays, so a failure hides nothing.
 */
async function filledCategories(): Promise<readonly CategoryId[]> {
  const filled = await Promise.all(
    CATEGORIES.map(async (category) => {
      try {
        const kind = CATEGORY_KIND[category];
        return (await listPublicAssets({ kind, page: 0, size: 1 })).totalItems > 0;
      } catch {
        return true;
      }
    }),
  );
  return CATEGORIES.filter((_, index) => filled[index]);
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
  const query = filters.query.trim();
  const [published, categories] = await Promise.all([loadPublished(filters), filledCategories()]);

  // The API already applied the review filter to this page.
  const items = published.ok ? published.page.items : [];
  const quiet = shareStudyNotice(items);
  const total = published.ok ? published.page.totalItems : 0;
  const counts = published.ok
    ? {
        all: published.all,
        approved: published.approved,
        "not-reviewed": published.all - published.approved,
      }
    : null;
  const totalPages = published.ok ? published.page.totalPages : 0;

  const unfiltered = published.ok && filtersToSearch({ ...filters, page: 0 }) === "";
  // Nothing of this kind at all: another search would not help.
  const emptyCategory = filters.category !== "all" && !categories.includes(filters.category);
  const outsidePage = published.ok && filters.page > 0 && filters.page >= totalPages;
  const meant = published.ok ? published.meant : null;
  const within = published.ok ? published.within : null;
  // Pages and pieces link to the search that found them.
  const shown = { ...filters, query: meant ?? filters.query, ...within };
  const search = filtersToSearch(shown);
  const pageHref = (page: number) => `/catalog${filtersToSearch({ ...shown, page })}`;
  return (
    <ClientMessages also={["catalog"]}>
      <CatalogFrame
        filters={filters}
        categories={categories}
        counts={counts}
        total={published.ok ? total : null}
        everywhere={published.ok && published.everywhere > total ? published.everywhere : null}
        meant={meant}
        within={within}
        moving={items.some(isLoaderEntry)}
        notice={quiet ? t(DEMO_SITE ? "notice.demo" : "notice.study") : null}
        pieces={items.length > 0 && <CatalogList entries={items} search={search} quiet={quiet} />}
      >
        {items.length === 0 && (
          <div className="container-page pb-16">
            {!published.ok && (
              <div role="status">
                <StateMessage title={t("unavailable.title")}>
                  <p>{t("unavailable.text")}</p>
                  <PublicApiError code={published.code} message={published.message}>
                    <Link
                      className={buttonClass("secondary")}
                      href={
                        query
                          ? `/docs/studies?${new URLSearchParams({ q: query })}`
                          : "/docs/studies"
                      }
                    >
                      {t("empty.studies")}
                    </Link>
                  </PublicApiError>
                </StateMessage>
              </div>
            )}
            {outsidePage && (
              <p className="py-10">
                {t.rich("outOfRange", {
                  link: (chunks) => <Link href={pageHref(0)}>{chunks}</Link>,
                })}
              </p>
            )}
            {published.ok && !outsidePage && (
              <StateMessage
                title={
                  unfiltered || emptyCategory ? t("empty.nothingTitle") : t("empty.noMatchTitle")
                }
              >
                <p>
                  {unfiltered
                    ? t("empty.nothingText")
                    : emptyCategory
                      ? t("empty.nothingOfKind")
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
            className="container-page pt-8 pb-16"
          />
        )}
      </CatalogFrame>
    </ClientMessages>
  );
}
