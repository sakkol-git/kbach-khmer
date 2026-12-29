import type { Locale } from "./config";

/** A moment for visitors anywhere, such as "Dec 30, 2026, 1:05 PM UTC". Text that is no date stays. */
export function formatUtc(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const text = date.toLocaleString(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
    ...(locale === "km" ? { hourCycle: "h23" } : {}),
  });
  return `${text} UTC`;
}

/** A moment in the reader's own time zone, such as "30 Dec, 13:05". */
export function formatLocal(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(locale === "en" ? "en-GB" : locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
