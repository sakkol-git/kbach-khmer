import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";

/** The saved choice, then the browser's preferred language, then English. */
export function resolveLocale(
  savedChoice: string | undefined,
  acceptLanguage: string | null,
): Locale {
  if (isLocale(savedChoice)) return savedChoice;
  const [preferred] = (acceptLanguage ?? "")
    .split(",")
    .map((entry) => {
      const [tag = "", ...parameters] = entry.split(";").map((part) => part.trim());
      const quality = parameters.find((parameter) => parameter.startsWith("q="));
      return {
        language: tag.toLowerCase().split("-")[0],
        quality: quality ? Number(quality.slice(2)) : 1,
      };
    })
    .filter(({ language, quality }) => isLocale(language) && quality > 0)
    .sort((a, b) => b.quality - a.quality);
  return isLocale(preferred?.language) ? preferred.language : DEFAULT_LOCALE;
}
