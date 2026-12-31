"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";
import { WallSurface } from "../../components/Wall";
import { TAB, TAB_LIST, buttonClass, cx } from "../../components/ui";
import { DEFAULT_COLOR } from "../../lib/artwork";
import {
  CATEGORIES,
  DEFAULT_FILTERS,
  filtersToSearch,
  type CatalogFilters,
  type CategoryId,
  type ReviewFilter,
} from "../../lib/catalog";
import { catalogColor, setCatalogColor, subscribeCatalogColor } from "../../lib/catalog-color";
import { isSideHidden, setSideHidden, subscribeSide } from "../../lib/catalog-side";
import { drawingsChoice, stillChoice } from "../../lib/catalog-view";
import { CatalogOptions } from "./CatalogOptions";

function SearchIcon({ className }: { readonly className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      width="20"
      height="20"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <circle cx="10" cy="10" r="7" />
      <path d="M15 15L21 21" />
    </svg>
  );
}

function SideIcon() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <rect x="3" y="4.5" width="18" height="15" rx="2" />
      <path d="M9 4.5V19.5" />
    </svg>
  );
}

/**
 * The catalog around its pieces. The bar chooses which pieces are shown; the
 * options beside them (in a sheet on small screens) change how they look.
 *
 * Filters live in the URL: each change replaces the query string, and the
 * server asks the API for the matching published assets. Typing is debounced.
 * The color is kept for the visit; the view stays on the page.
 */
export function CatalogFrame({
  filters: loaded,
  categories,
  counts,
  total,
  everywhere,
  meant,
  within,
  notice,
  pieces,
  moving,
  children,
}: {
  readonly filters: CatalogFilters;
  /** The categories that have something in them. */
  readonly categories: readonly CategoryId[];
  /** Results per review-status option, for the current search and category. */
  readonly counts: Record<ReviewFilter, number> | null;
  /** How many pieces match, or `null` when the server did not say. */
  readonly total: number | null;
  /** How many match in all categories, when that is more than in the chosen one. */
  readonly everywhere: number | null;
  /** The search shown in place of the one asked for, which found nothing. */
  readonly meant: string | null;
  /** The category a word of the search names, and what is searched for in it. */
  readonly within: { readonly category: CategoryId; readonly query: string } | null;
  /** What all pieces on this page are, when one sentence can say it. */
  readonly notice: string | null;
  /** The pieces of this page, drawn in the chosen color. */
  readonly pieces: ReactNode;
  /** Whether some of them move, so a visitor can stop them. */
  readonly moving: boolean;
  /** What follows the pieces, or stands in for them. */
  readonly children: ReactNode;
}) {
  const t = useTranslations("catalog");
  // What was chosen last, so a tab answers at once while its pieces load.
  const [filters, setFilters] = useOptimistic(loaded);
  // A new list fades in. The first one does not: artwork may be moving back into it.
  const list = filtersToSearch(loaded);
  const [seen, setSeen] = useState({ list, changed: false });
  if (seen.list !== list) setSeen({ list, changed: true });
  const color = useSyncExternalStore(subscribeCatalogColor, catalogColor, () => DEFAULT_COLOR);
  const drawings = useSyncExternalStore(drawingsChoice.subscribe, drawingsChoice.get, () => false);
  const still = useSyncExternalStore(stillChoice.subscribe, stillChoice.get, () => false);
  const [query, setQuery] = useState(loaded.query);
  // On small screens the field opens from a button, and stays while it is in use.
  const [searchOpen, setSearchOpen] = useState(loaded.query !== "");
  const searching = searchOpen || query !== "";
  const field = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const sideHidden = useSyncExternalStore(subscribeSide, isSideHidden, () => false);
  const sheet = useRef<HTMLDialogElement>(null);
  const kinds = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // What was asked for while offline.
  const [waiting, setWaiting] = useState<CatalogFilters | null>(null);
  // External navigation (e.g. the no-results reset link) can reuse this form.
  const [lastQuery, setLastQuery] = useState(loaded.query);
  if (lastQuery !== loaded.query) {
    setLastQuery(loaded.query);
    if (!pending) setQuery(loaded.query);
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // On small screens the chosen tab may be past the edge, for example after a link to it.
  useEffect(() => {
    const list = kinds.current;
    const tab = list?.querySelector('[aria-pressed="true"]');
    if (!list || !tab) return;
    const inside = list.getBoundingClientRect();
    const chosen = tab.getBoundingClientRect();
    list.scrollBy({ left: chosen.left + chosen.width / 2 - (inside.left + inside.width / 2) });
  }, [filters.category]);

  function go(next: CatalogFilters) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    // Offline, the browser would put its own error in place of the whole page.
    setWaiting(navigator.onLine ? null : next);
    if (!navigator.onLine) return;
    // The bar follows the page, so a choice made far down starts the list again.
    const start = results.current;
    if (start && start.getBoundingClientRect().top < 0) start.scrollIntoView();
    startTransition(() => {
      setFilters(next);
      router.replace(`${pathname}${filtersToSearch(next)}`, { scroll: false });
    });
  }

  useEffect(() => {
    if (!waiting) return;
    const resume = () => go(waiting);
    window.addEventListener("online", resume);
    return () => window.removeEventListener("online", resume);
  });

  /** Hides or shows the options, and keeps the piece being looked at where it is. */
  function toggleSide() {
    const top = results.current?.getBoundingClientRect().top ?? 0;
    const piece =
      top < 0
        ? [...document.querySelectorAll(".catalog-main [data-piece]")].find(
            (element) => element.getBoundingClientRect().bottom > window.innerHeight / 3,
          )
        : undefined;
    const before = piece?.getBoundingClientRect().top ?? 0;
    setSideHidden(!sideHidden);
    if (piece) window.scrollBy(0, piece.getBoundingClientRect().top - before);
  }

  // An empty category leads nowhere, unless it is the one being looked at.
  const tabs = (["all", ...CATEGORIES] as const).filter(
    (id) => id === "all" || id === filters.category || categories.includes(id),
  );
  const isFiltered =
    query.trim() !== "" ||
    filters.category !== DEFAULT_FILTERS.category ||
    filters.review !== DEFAULT_FILTERS.review;

  const options = (
    <CatalogOptions
      color={color}
      onColor={setCatalogColor}
      drawings={drawings}
      onDrawings={drawingsChoice.set}
      still={moving ? still : null}
      onStill={stillChoice.set}
      review={filters.review}
      onReview={(review) => go({ ...filters, query, review, page: 0 })}
      counts={counts}
    />
  );
  return (
    <div className="catalog">
      <aside className="catalog-side" aria-label={t("options.title")}>
        {options}
      </aside>
      <div className="catalog-main">
        <h1 className="container-page pt-8 text-title">{t("title")}</h1>
        {notice && <p className="container-page pt-2 text-small text-fg-muted">{notice}</p>}
        <form
          className="catalog-bar"
          role="search"
          aria-busy={pending}
          onSubmit={(event) => {
            event.preventDefault();
            go({ ...filters, query, page: 0 });
          }}
        >
          <div className="catalog-tabs">
            <button
              type="button"
              className={buttonClass("ghost", "square", "mr-3 -ml-3 max-lg:hidden")}
              aria-label={sideHidden ? t("options.show") : t("options.hide")}
              title={sideHidden ? t("options.show") : t("options.hide")}
              onClick={toggleSide}
            >
              <SideIcon />
            </button>
            <div
              ref={kinds}
              className={cx(TAB_LIST, "catalog-kinds")}
              role="group"
              aria-label={t("category.label")}
            >
              {tabs.map((category) => (
                <button
                  type="button"
                  key={category}
                  aria-pressed={filters.category === category}
                  className={TAB}
                  onClick={() => go({ ...filters, query, category, page: 0 })}
                >
                  {t(`category.${category}`)}
                </button>
              ))}
            </div>
            <div className="-mr-2 flex lg:hidden">
              <button
                type="button"
                className={buttonClass("ghost", "square")}
                aria-label={t("search.label")}
                aria-expanded={searching}
                aria-controls="catalog-search"
                onClick={() => {
                  // Shown first: a hidden field cannot take the focus.
                  flushSync(() => setSearchOpen(!searching));
                  field.current?.focus();
                }}
              >
                <SearchIcon />
              </button>
              <button
                type="button"
                className={buttonClass("ghost", "square")}
                aria-haspopup="dialog"
                onClick={() => sheet.current?.showModal()}
              >
                {filters.review === "all"
                  ? t("options.title")
                  : t("options.titleActive", { count: 1 })}
              </button>
            </div>
          </div>
          <div
            className={cx(
              "relative max-lg:-mx-gutter max-lg:border-t max-lg:border-border-subtle max-lg:px-gutter lg:w-80 lg:min-w-0",
              !searching && "max-lg:hidden",
            )}
          >
            <label className="sr-only" htmlFor="catalog-search">
              {t("search.label")}
            </label>
            <SearchIcon className="pointer-events-none absolute top-3 text-fg" />
            <input
              ref={field}
              id="catalog-search"
              className="h-control w-full bg-transparent pl-8 text-body text-ellipsis text-fg placeholder:text-fg-muted"
              type="search"
              value={query}
              maxLength={100}
              onChange={(event) => {
                const value = event.target.value;
                setQuery(value);
                if (timer.current) clearTimeout(timer.current);
                timer.current = setTimeout(() => {
                  // Someone who has just followed a link wants that page, not these results.
                  if (document.querySelector("a > [data-pending]")) return;
                  go({ ...filters, query: value, page: 0 });
                }, 300);
              }}
              placeholder={t("search.placeholder")}
              aria-describedby="catalog-search-help"
              autoComplete="off"
              spellCheck={false}
            />
            <span id="catalog-search-help" className="sr-only">
              {t("search.help")}
            </span>
          </div>
        </form>
        <dialog ref={sheet} aria-label={t("options.title")} className="catalog-sheet">
          {options}
          <button
            type="button"
            className={buttonClass("primary", "standard", "mt-6 w-full")}
            onClick={() => sheet.current?.close()}
          >
            {t("options.done")}
          </button>
        </dialog>
        <div
          ref={results}
          className="flex min-h-control container-page scroll-mt-5 flex-wrap items-center justify-between gap-x-4 py-1 text-small text-fg-muted"
        >
          <p role="status">
            {waiting
              ? t("filter.offline")
              : pending
                ? t("filter.updating")
                : total === null
                  ? ""
                  : within
                    ? t(within.query ? "resultsWithin" : "resultsCategory", {
                        category: t(`category.${within.category}`),
                        search: within.query,
                        count: total,
                      })
                    : meant
                      ? t("resultsMeant", { asked: loaded.query.trim(), meant, count: total })
                      : t("results", { count: total })}
          </p>
          <div className="-mr-3 flex flex-wrap max-sm:-ml-3">
            {everywhere !== null && !pending && (
              <button
                type="button"
                className={buttonClass("ghost", "compact")}
                onClick={() => go({ ...filters, query, category: "all", page: 0 })}
              >
                {t("filter.everywhere", { count: everywhere })}
              </button>
            )}
            {isFiltered && (
              <button
                type="button"
                className={buttonClass("ghost", "compact")}
                onClick={() => {
                  setQuery("");
                  go(DEFAULT_FILTERS);
                }}
              >
                {t("filter.clear")}
              </button>
            )}
          </div>
        </div>
        <div
          key={list}
          className={cx("catalog-results", seen.changed && "soft-in")}
          data-busy={pending || undefined}
        >
          {pieces && (
            <WallSurface color={color} drawings={drawings} still={still}>
              {pieces}
            </WallSurface>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
