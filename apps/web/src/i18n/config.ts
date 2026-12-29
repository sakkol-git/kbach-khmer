/** Languages of the interface (document/I18N_MASTER_PLAN.md). */
export const LOCALES = ["en", "km"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
