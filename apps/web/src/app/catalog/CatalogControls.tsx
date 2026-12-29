"use client";

import { Label, useLabel } from "../../components/LanguagePreview";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  CATEGORIES,
  DEFAULT_FILTERS,
  REVIEWED_TEXT,
  filtersToSearch,
  type CatalogFilters,
  type ReviewFilter,
} from "../../lib/catalog";
import { DEMO_SITE } from "../../lib/api/config";
import { SELECT, SELECT_QUIET, buttonClass } from "../../components/ui";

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

  const reviewControl = (select: string) => (
    <label className="flex min-w-0 items-center gap-2 text-small text-fg-muted">
      <Label id="Cultural review" />
      <select
        className={select}
        value={filters.review}
        onChange={(event) =>
          go({ ...filters, query, review: event.target.value as ReviewFilter, page: 0 })
        }
      >
        <option value="all">Any{counts && ` (${counts.all})`}</option>
        <option value="approved">
          {DEMO_SITE ? REVIEWED_TEXT : label("Verified")}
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
    <div className="mt-6 sm:mt-8">
      <form
        className="flex flex-wrap items-center gap-x-6 border-b border-border lg:gap-x-8"
        role="search"
        aria-busy={pending}
        onSubmit={(event) => {
          event.preventDefault();
          go({ ...filters, query, page: 0 });
        }}
      >
        <div className="relative min-w-0 flex-[1_1_100%] lg:flex-1">
          <label className="sr-only" htmlFor="catalog-search">
            Search
          </label>
          <svg
            className="pointer-events-none absolute top-3 left-0 text-fg"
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
          <input
            id="catalog-search"
            className="h-control w-full bg-transparent pr-2 pl-8 text-subheading text-fg placeholder:text-fg-muted"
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
        <div className="mr-auto flex gap-6 lg:mr-0" role="group" aria-label="Category">
          {[{ id: "all" as const, label: "All" }, ...CATEGORIES].map((category) => (
            <button
              type="button"
              key={category.id}
              aria-pressed={filters.category === category.id}
              className="tab-line"
              onClick={() => go({ ...filters, query, category: category.id, page: 0 })}
            >
              <Label
                id={category.id === "icon" ? "Icons" : category.id === "border" ? "Borders" : "All"}
              />
            </button>
          ))}
        </div>
        <div className="-mr-2 hidden lg:block">{reviewControl(SELECT_QUIET)}</div>
        <button
          type="button"
          className={buttonClass("ghost", "standard", "-mr-4 lg:hidden")}
          onClick={() => sheet.current?.showModal()}
        >
          <Label id="Filters" />
          {filters.review !== "all" ? " (1)" : ""}
        </button>
        <dialog ref={sheet} aria-label="Filters" className="filter-sheet">
          <h2 className="text-subheading">
            <Label id="Filters" />
          </h2>
          <div className="my-5">{reviewControl(SELECT)}</div>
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
        className={
          pending || isFiltered ? "flex items-center justify-between pt-3 text-small" : "sr-only"
        }
      >
        <p className="text-fg-muted" aria-live="polite">
          {pending
            ? "Updating…"
            : filters.review === "all"
              ? ""
              : filters.review === "approved"
                ? REVIEWED_TEXT
                : "No cultural review"}
        </p>
        {isFiltered ? (
          <button
            type="button"
            className={buttonClass("ghost", "compact")}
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
