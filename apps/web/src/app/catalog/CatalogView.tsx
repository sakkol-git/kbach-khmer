"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATEGORIES,
  catalogWith,
  DEFAULT_FILTERS,
  filterCatalog,
  filtersToSearch,
  reviewCounts,
  type CatalogFilters,
  type CategoryId,
  type ReviewFilter,
} from "../../lib/catalog";
import { AssetCard } from "../../components/AssetCard";
import { publicDemoEntries } from "../../lib/workflow/public";
import { useWorkflowState } from "../../lib/workflow/store";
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

export function CatalogView({ initial }: { readonly initial: CatalogFilters }) {
  const [filters, setFilters] = useState<CatalogFilters>(initial);
  // Published demonstration icons join the package assets (empty when the
  // local workflow demo is off, and on the server).
  const workflow = useWorkflowState();
  const entries = useMemo(() => catalogWith(publicDemoEntries(workflow)), [workflow]);
  const results = useMemo(() => filterCatalog(entries, filters), [entries, filters]);
  const counts = useMemo(() => reviewCounts(entries, filters), [entries, filters]);
  const isFiltered =
    filters.query.trim() !== "" ||
    filters.category !== DEFAULT_FILTERS.category ||
    filters.review !== DEFAULT_FILTERS.review;

  // Keep the URL shareable without adding history entries per keystroke.
  useEffect(() => {
    const search = filtersToSearch(filters);
    if (search !== window.location.search) {
      window.history.replaceState(null, "", `${window.location.pathname}${search}`);
    }
  }, [filters]);

  function update(patch: Partial<CatalogFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
  }

  return (
    <div className="grid gap-6">
      <form
        className={cx(CARD, "grid grid-cols-2 items-start gap-4 p-5 md:grid-cols-[2fr_1fr_1fr]")}
        role="search"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className={cx(FIELD, "col-span-2 md:col-span-1")}>
          <label className={FIELD_LABEL} htmlFor="catalog-search">
            Search
          </label>
          <input
            id="catalog-search"
            className={INPUT}
            type="search"
            value={filters.query}
            onChange={(event) => update({ query: event.target.value })}
            placeholder="Try ‘stepped’ or ‘dotted’"
            aria-describedby="catalog-search-help"
            autoComplete="off"
            spellCheck={false}
          />
          <span id="catalog-search-help" className={FIELD_HELP}>
            Matches Khmer and English names, aliases and asset IDs.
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
            onChange={(event) => update({ category: event.target.value as CategoryId | "all" })}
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
            Review status
          </label>
          <select
            id="catalog-review"
            className={SELECT}
            value={filters.review}
            onChange={(event) => update({ review: event.target.value as ReviewFilter })}
          >
            <option value="all">Any status ({counts.all})</option>
            <option value="approved">Approved ({counts.approved})</option>
            <option value="not-reviewed">Not reviewed ({counts["not-reviewed"]})</option>
          </select>
        </div>
      </form>

      <div className="flex min-h-8 items-center justify-between gap-3 text-sm">
        <p role="status" aria-live="polite" className="text-fg-muted">
          {results.length === 1 ? "1 asset" : `${results.length} assets`}
          {isFiltered
            ? results.length === 1
              ? " matches your filters"
              : " match your filters"
            : ""}
        </p>
        {isFiltered ? (
          <button
            type="button"
            className={buttonClass("ghost", "sm")}
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {results.length > 0 ? (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-5 p-0">
          {results.map((entry) => (
            <AssetCard key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <div className={cx(CARD, "grid justify-items-center gap-3 px-6 py-16 text-center")}>
          <h2 className="text-xl">No assets match</h2>
          <p className="text-fg-muted">
            {filters.review === "approved"
              ? "No artwork has been approved yet. The catalog currently holds development fixtures only."
              : "Try a different name or spelling, or clear the filters."}
          </p>
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
