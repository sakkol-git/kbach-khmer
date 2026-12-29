import { getRequestConfig } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { DEFAULT_LOCALE, KHMER_UI, LOCALE_COOKIE, type Locale } from "./config";
import { loadMessages } from "./messages";
import { resolveLocale } from "./resolve";

/** Reading the cookie makes a page render on every request, so do it only when needed. */
async function requestLocale(): Promise<Locale> {
  if (!KHMER_UI) return DEFAULT_LOCALE;
  const [saved, browser] = [await cookies(), await headers()];
  return resolveLocale(saved.get(LOCALE_COOKIE)?.value, browser.get("accept-language"));
}

export default getRequestConfig(async () => {
  const locale = await requestLocale();
  return { locale, messages: await loadMessages(locale), timeZone: "UTC" };
});
