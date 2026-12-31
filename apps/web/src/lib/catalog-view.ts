/**
 * How the catalog's pieces are shown: as drawings, and with loaders standing
 * still. Kept for the visit like the color (`catalog-color.ts`), so a visitor
 * who comes back from a piece finds the catalog as they left it.
 */
export interface VisitChoice {
  readonly subscribe: (listener: () => void) => () => void;
  readonly get: () => boolean;
  readonly set: (on: boolean) => void;
}

function visitChoice(key: string): VisitChoice {
  const listeners = new Set<() => void>();
  /** The choice of this page load, for when storage is blocked. */
  let chosen: boolean | null = null;
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    get() {
      if (chosen === null) {
        try {
          chosen = sessionStorage.getItem(key) === "on";
        } catch {
          // Storage can be blocked; the choice then lasts until the page reloads.
          chosen = false;
        }
      }
      return chosen;
    },
    set(on) {
      chosen = on;
      try {
        if (on) sessionStorage.setItem(key, "on");
        else sessionStorage.removeItem(key);
      } catch {
        // As above.
      }
      for (const listener of listeners) listener();
    },
  };
}

export const drawingsChoice = visitChoice("kbach-catalog-drawings");
export const stillChoice = visitChoice("kbach-catalog-still");
