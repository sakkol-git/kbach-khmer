/** Languages of the interface (document/I18N_MASTER_PLAN.md). */
export const LOCALES = ["en", "km"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/** Each language by its own name, whatever the interface language is. */
export const LOCALE_NAMES: Record<Locale, string> = { en: "English", km: "ខ្មែរ" };

/** Holds the visitor's choice, `en` or `km`. */
export const LOCALE_COOKIE = "KHMERCANVAS_LOCALE";

/**
 * Whether people can use the Khmer interface: `NEXT_PUBLIC_KHMERCANVAS_KHMER_UI=true`.
 * It stays off in production until a fluent reviewer approves the text. Next.js
 * fixes the value at build time. While it is off, pages do not read the cookie,
 * so they can still be prerendered.
 */
export const KHMER_UI = process.env.NEXT_PUBLIC_KHMERCANVAS_KHMER_UI === "true";

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}
