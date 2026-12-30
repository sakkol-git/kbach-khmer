import type { Locale } from "./config";

/**
 * Chrome has no Khmer dates: it writes English month names on a Khmer page,
 * which then differ from the server's. So the months are written here.
 */
const KHMER_MONTHS = [
  "មករា",
  "កុម្ភៈ",
  "មីនា",
  "មេសា",
  "ឧសភា",
  "មិថុនា",
  "កក្កដា",
  "សីហា",
  "កញ្ញា",
  "តុលា",
  "វិច្ឆិកា",
  "ធ្នូ",
] as const;

/** "30 ធ្នូ, 13:05", or "30 ធ្នូ 2026, 13:05" with the year. */
function khmer(date: Date, zone: { readonly timeZone?: "UTC"; readonly year: boolean }): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      ...(zone.timeZone ? { timeZone: zone.timeZone } : {}),
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );
  const month = KHMER_MONTHS[Number(parts.month) - 1];
  const day = [Number(parts.day), month, ...(zone.year ? [parts.year] : [])].join(" ");
  return `${day}, ${parts.hour}:${parts.minute}`;
}

/** A moment for visitors anywhere, such as "Dec 30, 2026, 1:05 PM UTC". Text that is no date stays. */
export function formatUtc(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const text =
    locale === "km"
      ? khmer(date, { timeZone: "UTC", year: true })
      : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  return `${text} UTC`;
}

/** A day without a time, from "2026-12-30": "Dec 30, 2026". Text that is no date stays. */
export function formatDay(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  // The Khmer moment without its time.
  return locale === "km"
    ? khmer(date, { timeZone: "UTC", year: true }).replace(/,.*$/, "")
    : date.toLocaleString(locale, { dateStyle: "medium", timeZone: "UTC" });
}

/** A moment in the reader's own time zone, such as "30 Dec, 13:05". */
export function formatLocal(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (locale === "km") return khmer(date, { year: false });
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
