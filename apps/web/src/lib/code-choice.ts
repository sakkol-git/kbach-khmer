/**
 * Which kind of code a visitor reads: CSS, React, Vue and so on. Every code
 * example with tabs opens on it, so a React developer picks "React" once.
 * Kept in localStorage as tab ids, newest first, because not every example has
 * every kind: after "SVG" on an icon, a border still opens on "React".
 */
export const CODE_STORAGE_KEY = "kbach-code";

const KEPT = 6;
const listeners = new Set<() => void>();
/** The choices of this page load, for when storage is blocked. */
let chosen: string | null = null;

export function subscribeCodeChoice(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The chosen tab ids as one text, so that an unchanged choice compares equal. */
export function codeChoice(): string {
  if (chosen === null) {
    try {
      chosen = localStorage.getItem(CODE_STORAGE_KEY) ?? "";
    } catch {
      // Storage can be blocked; the choice then lasts until the page reloads.
      chosen = "";
    }
  }
  return chosen;
}

export function chooseCode(id: string): void {
  const others = codeChoice()
    .split(" ")
    .filter((other) => other && other !== id);
  chosen = [id, ...others].slice(0, KEPT).join(" ");
  try {
    localStorage.setItem(CODE_STORAGE_KEY, chosen);
  } catch {
    // As above.
  }
  for (const listener of listeners) listener();
}

/** The tab to show: the newest choice these tabs have, or else the first tab. */
export function chosenTab(choice: string, ids: readonly string[]): number {
  const id = choice.split(" ").find((option) => ids.includes(option));
  return id === undefined ? 0 : ids.indexOf(id);
}
