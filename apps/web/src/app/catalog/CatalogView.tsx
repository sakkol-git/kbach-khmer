"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATALOG,
  CATEGORIES,
  DEFAULT_FILTERS,
  filterCatalog,
  filtersToSearch,
  type CatalogFilters,
  type CategoryId,
  type ReviewFilter,
} from "../../lib/catalog";
import { AssetCard } from "../../components/AssetCard";

export function CatalogView({ initial }: { readonly initial: CatalogFilters }) {
  const [filters, setFilters] = useState<CatalogFilters>(initial);
  const results = useMemo(() => filterCatalog(CATALOG, filters), [filters]);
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
    <div className="catalog">
      <form className="catalog__filters card" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field catalog__search">
          <label className="field__label" htmlFor="catalog-search">
            Search
          </label>
          <input
            id="catalog-search"
            className="input"
            type="search"
            value={filters.query}
            onChange={(event) => update({ query: event.target.value })}
            placeholder="Name in Khmer or English"
            aria-describedby="catalog-search-help"
            autoComplete="off"
            spellCheck={false}
          />
          <span id="catalog-search-help" className="field__help">
            Matches Khmer and English names, aliases and asset IDs.
          </span>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="catalog-category">
            Category
          </label>
          <select
            id="catalog-category"
            className="select"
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
        <div className="field">
          <label className="field__label" htmlFor="catalog-review">
            Review status
          </label>
          <select
            id="catalog-review"
            className="select"
            value={filters.review}
            onChange={(event) => update({ review: event.target.value as ReviewFilter })}
          >
            <option value="all">Any status</option>
            <option value="approved">Approved</option>
            <option value="not-reviewed">Not reviewed</option>
          </select>
        </div>
      </form>

      <div className="catalog__summary">
        <p role="status" aria-live="polite" className="muted">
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
            className="button button--ghost button--small"
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {results.length > 0 ? (
        <ul className="asset-grid">
          {results.map((entry) => (
            <AssetCard key={entry.id} entry={entry} />
          ))}
        </ul>
      ) : (
        <div className="empty-state card">
          <h2>No assets match</h2>
          <p className="muted">
            {filters.review === "approved"
              ? "No artwork has been approved yet. The catalog currently holds development fixtures only."
              : "Try a different name or spelling, or clear the filters."}
          </p>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
