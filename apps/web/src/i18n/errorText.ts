import { useLocale, useTranslations } from "next-intl";
import type { ApiError } from "../lib/api/client";

/**
 * What to say about an API error. The API writes English, and often more
 * precisely than its code allows. English shows that text. Another language
 * shows the text for the code, with the API's own words as a detail to mark
 * `lang="en"`.
 */
export function useErrorText() {
  const t = useTranslations("errors.api");
  const english = useLocale() === "en";
  return ({ code, message }: Pick<ApiError, "code" | "message">) =>
    english ? { text: message, detail: null } : { text: t(code), detail: message };
}
