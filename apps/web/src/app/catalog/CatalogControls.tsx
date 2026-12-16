"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  CATEGORIES,
  DEFAULT_FILTERS,
  filtersToSearch,
  type CatalogFilters,
  type CategoryId,
  type ReviewFilter,
} from "../../lib/catalog";
import {
  CARD,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  SELECT,
  buttonClass,
  cx,
} from "../../components/ui";

/**
 * The catalog's search form. Filters live in the URL: each change replaces
 * the query string, and the server renders the matching fixtures and asks
 * the API for the matching published assets. Typing is debounced.
 */
export function CatalogControls({
  filters,
  counts,
}: {
  readonly filters: CatalogFilters;
  /** Results per review-status option, for the current search and category. */
  readonly counts: Record<ReviewFilter, number> | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.query);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function go(next: CatalogFilters) {
    if (timer.current) clearTimeout(timer.current);
    startTransition(() => {
      router.replace(`${pathname}${filtersToSearch(next)}`, { scroll: false });
    });
  }

  const isFiltered =
    query.trim() !== "" ||
    filters.category !== DEFAULT_FILTERS.category ||
    filters.review !== DEFAULT_FILTERS.review;

  return (
    <div className="grid gap-3">
      <form
        className={cx(CARD, "grid grid-cols-2 items-start gap-4 p-5 md:grid-cols-[2fr_1fr_1fr]")}
        role="search"
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          go({ ...filters, query, page: 0 });
        }}
      >
        <div className={cx(FIELD, "col-span-2 md:col-span-1")}>
          <label className={FIELD_LABEL} htmlFor="catalog-search">
            Search
          </label>
          <input
            id="catalog-search"
            className={INPUT}
            type="search"
            value={query}
            maxLength={100}
            onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => go({ ...filters, query: value, page: 0 }), 300);
            }}
            placeholder="Try ‘stepped’ or ‘dotted’"
            aria-describedby="catalog-search-help"
            autoComplete="off"
            spellCheck={false}
          />
          <span id="catalog-search-help" className={FIELD_HELP}>
            Matches Khmer and English names and asset IDs.
          </span>
        </div>
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor="catalog-category">
            Category
          </label>
          <select
            id="catalog-category"
            className={SELECT}
            value={filters.category}
            onChange={(event) =>
              go({
                ...filters,
                query,
                category: event.target.value as CategoryId | "all",
                page: 0,
              })
            }
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </select>
        </div>
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor="catalog-review">
            Cultural review
          </label>
          <select
            id="catalog-review"
            className={SELECT}
            value={filters.review}
            onChange={(event) =>
              go({ ...filters, query, review: event.target.value as ReviewFilter, page: 0 })
            }
          >
            <option value="all">Any status{counts ? ` (${counts.all})` : ""}</option>
            <option value="approved">Verified{counts ? ` (${counts.approved})` : ""}</option>
            <option value="not-reviewed">
              Not reviewed{counts ? ` (${counts["not-reviewed"]})` : ""}
            </option>
          </select>
        </div>
      </form>
      <div className="flex min-h-8 items-center justify-between gap-3 text-sm">
        <p className="text-fg-muted" aria-live="polite">
          {pending ? "Updating…" : ""}
        </p>
        {isFiltered ? (
          <button
            type="button"
            className={buttonClass("ghost", "sm")}
            onClick={() => {
              setQuery("");
              go(DEFAULT_FILTERS);
            }}
          >
            Clear filters
          </button>
        ) : null}
      </div>
    </div>
  );
}
