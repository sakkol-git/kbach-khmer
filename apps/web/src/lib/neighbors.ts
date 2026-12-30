/**
 * The pieces around one piece: the previous and the next in the list its visitor
 * came from, and a few more of its kind for the end of its page.
 */
import { listPublicAssets, type PublicPage } from "./api/public";
import { CATEGORY_KIND, type CatalogEntry, type CatalogFilters } from "./catalog";

export interface Neighbors {
  readonly previous: CatalogEntry | null;
  readonly next: CatalogEntry | null;
  readonly more: readonly CatalogEntry[];
}

const NONE: Neighbors = { previous: null, next: null, more: [] };

/** As many as on a catalog page, so both share the lists the website keeps. */
const PAGE_SIZE = 24;

/** The neighbors of one piece in a list. `more` holds those after it, then those before it. */
export function pickNeighbors(
  list: readonly CatalogEntry[],
  id: string,
  count: number,
): Neighbors | null {
  const at = list.findIndex((entry) => entry.id === id);
  if (at < 0) return null;
  const before = list.slice(0, at).reverse();
  const after = list.slice(at + 1);
  return {
    previous: before[0] ?? null,
    next: after[0] ?? null,
    more: [...after, ...before].slice(0, count),
  };
}

type Load = (page: number) => Promise<PublicPage>;

/** Finds the page of a list that holds the piece, and adds the pages beside it where they are needed. */
export async function neighborsInPages(
  load: Load,
  id: string,
  count: number,
  guess = 0,
): Promise<Neighbors | null> {
  const holds = (page: PublicPage) => page.items.some((entry) => entry.id === id);
  let found = await load(guess);
  if (!holds(found)) {
    const others = Array.from({ length: found.totalPages }, (_, page) => page);
    const pages = await Promise.all(others.filter((page) => page !== guess).map(load));
    const other = pages.find(holds);
    if (!other) return null;
    found = other;
  }
  const at = found.items.findIndex((entry) => entry.id === id);
  const [before, after] = await Promise.all([
    at === 0 && found.page > 0 ? load(found.page - 1) : null,
    at + count >= found.items.length && found.page + 1 < found.totalPages
      ? load(found.page + 1)
      : null,
  ]);
  const list = [...(before?.items ?? []), ...found.items, ...(after?.items ?? [])];
  return pickNeighbors(list, id, count);
}

/**
 * The neighbors of a published piece, among the matches of the search it was
 * opened from. A page works without them, so a failure leaves them out.
 */
export async function neighborsOf(
  entry: CatalogEntry,
  filters: CatalogFilters,
  count: number,
): Promise<Neighbors> {
  const kind = CATEGORY_KIND[entry.kind];
  const q = filters.query.trim() || undefined;
  const culturalReview = filters.review === "all" ? undefined : filters.review;
  const inKind: Load = (page) => listPublicAssets({ kind, page, size: PAGE_SIZE });
  const inSearch: Load = (page) =>
    listPublicAssets({ q, kind, culturalReview, page, size: PAGE_SIZE });
  try {
    const guess = filters.category === entry.kind ? filters.page : 0;
    const near = await neighborsInPages(inSearch, entry.id, count, guess);
    // A narrow search has few others to show, so its end is filled from the whole kind.
    if (near && near.more.length >= count) return near;
    const all = await neighborsInPages(inKind, entry.id, count);
    if (near) return { ...near, more: all?.more ?? near.more };
    // A study the server has not published is in no list.
    return all ?? { ...NONE, more: (await inKind(0)).items.slice(0, count) };
  } catch {
    return NONE;
  }
}
