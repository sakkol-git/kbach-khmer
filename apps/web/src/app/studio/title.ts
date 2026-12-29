import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Messages } from "../../i18n/messages";

/** `generateMetadata` for a Studio page titled `studio.title.<key>`. */
export function studioTitle(key: keyof Messages["studio"]["title"]) {
  return async (): Promise<Metadata> => {
    const t = await getTranslations("studio.title");
    return { title: t(key) };
  };
}
