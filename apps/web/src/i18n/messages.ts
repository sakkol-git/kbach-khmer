/**
 * Loads the interface text for one language. English is complete and typed.
 * Khmer may have gaps while it waits for review; a gap shows the English text.
 * `messages.test.ts` checks the files.
 */
import asset from "../../messages/en/asset.json";
import catalog from "../../messages/en/catalog.json";
import designer from "../../messages/en/designer.json";
import docs from "../../messages/en/docs.json";
import docsNav from "../../messages/en/docsNav.json";
import errors from "../../messages/en/errors.json";
import home from "../../messages/en/home.json";
import review from "../../messages/en/review.json";
import shell from "../../messages/en/shell.json";
import studio from "../../messages/en/studio.json";
import svgImport from "../../messages/en/svgImport.json";
import workflow from "../../messages/en/workflow.json";
import type { Locale } from "./config";

const english = {
  asset,
  catalog,
  designer,
  docs,
  docsNav,
  errors,
  home,
  review,
  shell,
  studio,
  svgImport,
  workflow,
};

export type Messages = typeof english;

export interface MessageTree {
  readonly [key: string]: string | MessageTree;
}

/** `base` with every text that `translation` also has replaced. */
export function withFallback(base: MessageTree, translation: MessageTree): MessageTree {
  const merged: Record<string, string | MessageTree> = { ...base };
  for (const [key, value] of Object.entries(translation)) {
    const fallback = base[key];
    merged[key] =
      typeof value === "object" && typeof fallback === "object"
        ? withFallback(fallback, value)
        : value;
  }
  return merged;
}

export async function loadMessages(locale: Locale): Promise<Messages> {
  if (locale === "en") return english;
  const { default: khmer } = await import("./messages.km");
  return withFallback(english, khmer) as Messages;
}
