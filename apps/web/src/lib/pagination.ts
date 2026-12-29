/** The most places a list of page numbers takes, so its width stays the same on every page. */
const PLACES = 7;

/**
 * The page numbers to offer, counted from 0, with `null` where some are left
 * out. The first, last and neighboring pages are always there.
 */
export function pageItems(page: number, totalPages: number): (number | null)[] {
  const run = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const last = totalPages - 1;
  if (totalPages <= PLACES) return run(0, last);
  if (page <= 3) return [...run(0, 4), null, last];
  if (page >= last - 3) return [0, null, ...run(last - 4, last)];
  return [0, null, ...run(page - 1, page + 1), null, last];
}

/** Which items a page shows, such as "49–72", or `null` when it shows them all. */
export function pageRange({
  page,
  size,
  totalItems,
}: {
  page: number;
  size: number;
  totalItems: number;
}): string | null {
  if (totalItems <= size) return null;
  const first = page * size + 1;
  const last = Math.min(totalItems, first + size - 1);
  return first === last ? `${first}` : `${first}–${last}`;
}
