/**
 * The color the catalog's pieces are drawn in. It is kept for the visit, so it
 * is still there after looking at a piece, on the next page of results and
 * after a reload. A color chosen on a piece's own page counts too. A new visit
 * starts in the default color again.
 */
import { isHexColor } from "kbach-khmer";
import { DEFAULT_COLOR } from "./artwork";

export const COLOR_STORAGE_KEY = "kbach-catalog-color";

const listeners = new Set<() => void>();
/** The choice of this page load, for when storage is blocked. */
let chosen: string | null = null;

export function subscribeCatalogColor(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function catalogColor(): string {
  if (chosen === null) {
    try {
      const stored = sessionStorage.getItem(COLOR_STORAGE_KEY);
      if (stored && isHexColor(stored)) chosen = stored.toLowerCase();
    } catch {
      // Storage can be blocked; the choice then lasts until the page reloads.
    }
  }
  return chosen ?? DEFAULT_COLOR;
}

export function setCatalogColor(color: string): void {
  chosen = color.toLowerCase();
  try {
    if (chosen === DEFAULT_COLOR) sessionStorage.removeItem(COLOR_STORAGE_KEY);
    else sessionStorage.setItem(COLOR_STORAGE_KEY, chosen);
  } catch {
    // As above.
  }
  for (const listener of listeners) listener();
}
