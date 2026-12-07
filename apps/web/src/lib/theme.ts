/**
 * Theme preference: "system" follows prefers-color-scheme; "light" and "dark"
 * set `data-theme` on <html>, which design/tokens.css reads. The choice is kept
 * in localStorage under THEME_STORAGE_KEY.
 */
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "kbach-theme";

export const THEME_CHOICES: readonly ThemeChoice[] = ["system", "light", "dark"];

export function parseThemeChoice(value: unknown): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system";
}

/**
 * Runs in <head> before first paint so a stored theme never flashes. Kept tiny
 * and dependency-free; errors (for example, storage blocked) leave the system
 * theme in place.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`;
