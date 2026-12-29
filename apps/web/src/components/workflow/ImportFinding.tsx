"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ImportIssueLike } from "../../lib/api/client";

/**
 * What the SVG importer found, or how to correct it. The importer writes
 * English that names the exact shape and value. Another language shows the text
 * for the code first and keeps the importer's words, which can say more.
 */
export function ImportFinding({
  of: { code, message, fix },
  part,
}: {
  readonly of: Pick<ImportIssueLike, "code" | "message" | "fix">;
  readonly part: "message" | "fix";
}) {
  const t = useTranslations("svgImport");
  const english = useLocale() === "en";
  const original = part === "message" ? message : fix;
  if (english) return original;
  // A newer importer can send a code that this website does not know yet.
  const key = `${code}.${part}` as "EMPTY.message";
  const text = t.has(key) ? t(key) : part === "message" ? t("unknown.message") : null;
  return (
    <>
      {text} {original ? <span lang="en">{original}</span> : null}
    </>
  );
}
