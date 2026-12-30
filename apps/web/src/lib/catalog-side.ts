/**
 * Whether the catalog's options stay open beside the pieces on wide screens.
 * `data-catalog-side="hidden"` on <html> hides them, which globals.css reads.
 * The choice is kept in localStorage.
 */

export const SIDE_STORAGE_KEY = "kbach-catalog-side";

const ATTRIBUTE = "data-catalog-side";
const HIDDEN = "hidden";

/** Runs in <head> before first paint, so hidden options never show for a moment. */
export const SIDE_INIT_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(
  SIDE_STORAGE_KEY,
)})==="${HIDDEN}")document.documentElement.setAttribute("${ATTRIBUTE}","${HIDDEN}");}catch(e){}})();`;

const listeners = new Set<() => void>();

export function subscribeSide(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSideHidden(hidden: boolean): void {
  if (hidden) document.documentElement.setAttribute(ATTRIBUTE, HIDDEN);
  else document.documentElement.removeAttribute(ATTRIBUTE);
  try {
    if (hidden) localStorage.setItem(SIDE_STORAGE_KEY, HIDDEN);
    else localStorage.removeItem(SIDE_STORAGE_KEY);
  } catch {
    // Storage can be blocked; the choice still applies until the page reloads.
  }
  for (const listener of listeners) listener();
}

export function isSideHidden(): boolean {
  return document.documentElement.hasAttribute(ATTRIBUTE);
}
