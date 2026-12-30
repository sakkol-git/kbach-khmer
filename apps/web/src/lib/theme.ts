/**
 * The site follows prefers-color-scheme until the visitor picks a theme. The
 * choice sets `data-theme` on <html>, which design/tokens.css reads, and is
 * kept in localStorage under THEME_STORAGE_KEY.
 */
export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "kbach-theme";

/**
 * Runs in <head> before first paint so a stored theme never flashes. Kept tiny
 * and dependency-free; errors (for example, storage blocked) leave the system
 * theme in place.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t);}catch(e){}})();`;
