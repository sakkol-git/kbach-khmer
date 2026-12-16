"use client";

import { Label, useLabel } from "../../components/LanguagePreview";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  CATEGORIES,
  DEFAULT_FILTERS,
  filtersToSearch,
  type CatalogFilters,
  type ReviewFilter,
} from "../../lib/catalog";
import { FIELD, INPUT, SELECT, buttonClass, cx } from "../../components/ui";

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
  const label = useLabel();
  const sheet = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.query);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // External navigation (e.g. the no-results reset link) can reuse this form.
  const [lastQuery, setLastQuery] = useState(filters.query);
  if (lastQuery !== filters.query) {
    setLastQuery(filters.query);
    if (!pending) setQuery(filters.query);
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function go(next: CatalogFilters) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    startTransition(() => {
      router.replace(`${pathname}${filtersToSearch(next)}`, { scroll: false });
    });
  }

  const isFiltered =
    query.trim() !== "" ||
    filters.category !== DEFAULT_FILTERS.category ||
    filters.review !== DEFAULT_FILTERS.review;

  const reviewControl = (
    <label className="flex min-w-0 items-center gap-2 text-sm text-fg-muted">
      <Label id="Cultural review" />
      <select
        className={cx(SELECT, "w-auto! min-w-0 text-sm!")}
        value={filters.review}
        onChange={(event) =>
          go({ ...filters, query, review: event.target.value as ReviewFilter, page: 0 })
        }
      >
        <option value="all">Any{counts && ` (${counts.all})`}</option>
        <option value="approved">
          {label("Verified")}
          {counts && ` (${counts.approved})`}
        </option>
        <option value="not-reviewed">
          {label("Not reviewed")}
          {counts && ` (${counts["not-reviewed"]})`}
        </option>
      </select>
    </label>
  );
  return (
    <div className="grid gap-3">
      <form
        className="grid grid-cols-[1fr_auto] items-center gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto]"
        role="search"
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          go({ ...filters, query, page: 0 });
        }}
      >
        <div className={cx(FIELD, "relative col-span-2 lg:col-span-1")}>
          <label className="sr-only" htmlFor="catalog-search">
            Search
          </label>
          <svg
            className="absolute top-3.5 left-4 text-fg-muted"
            aria-hidden="true"
            width="20"
            height="20"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="M15 15L21 21" />
          </svg>
          <input
            id="catalog-search"
            className={cx(INPUT, "min-h-12! bg-surface-raised pl-11!")}
            type="search"
            value={query}
            maxLength={100}
            onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => go({ ...filters, query: value, page: 0 }), 300);
            }}
            placeholder={label("Search in Khmer or English")}
            aria-describedby="catalog-search-help"
            autoComplete="off"
            spellCheck={false}
          />
          <span id="catalog-search-help" className="sr-only">
            Matches Khmer and English names and asset IDs.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Category">
          {[{ id: "all" as const, label: "All" }, ...CATEGORIES].map((category) => (
            <button
              type="button"
              key={category.id}
              aria-pressed={filters.category === category.id}
              className={buttonClass(
                "ghost",
                "md",
                "px-2! aria-pressed:bg-accent-subtle aria-pressed:text-accent-text sm:px-3!",
              )}
              onClick={() => go({ ...filters, query, category: category.id, page: 0 })}
            >
              <Label
                id={category.id === "icon" ? "Icons" : category.id === "border" ? "Borders" : "All"}
              />
            </button>
          ))}
        </div>
        <div className="hidden lg:block">{reviewControl}</div>
        <button
          type="button"
          className={buttonClass("secondary", "sm", "min-h-10! lg:hidden")}
          onClick={() => sheet.current?.showModal()}
        >
          <Label id="Filters" />
          {filters.review !== "all" ? " · 1" : ""}
        </button>
        <dialog ref={sheet} aria-label="Filters" className="filter-sheet">
          <h2 className="text-lg">
            <Label id="Filters" />
          </h2>
          <div className="my-5">{reviewControl}</div>
          <div className="flex gap-3">
            <button
              type="button"
              className={buttonClass()}
              onClick={() => {
                go({ ...filters, query, review: "all", page: 0 });
                sheet.current?.close();
              }}
            >
              Reset review
            </button>
            <button
              type="button"
              className={buttonClass("primary")}
              onClick={() => sheet.current?.close()}
            >
              <Label id="Done" />
            </button>
          </div>
        </dialog>
      </form>
      <div
        className={pending || isFiltered ? "flex items-center justify-between text-sm" : "sr-only"}
      >
        <p className="text-fg-muted" aria-live="polite">
          {pending
            ? "Updating…"
            : filters.review === "all"
              ? ""
              : filters.review === "approved"
                ? "Culturally verified"
                : "No cultural review"}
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
            <Label id="Clear filters" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
