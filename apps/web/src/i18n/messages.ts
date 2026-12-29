/**
 * Loads the interface text for one language. English is complete and typed.
 * Khmer may have gaps while it waits for review; a gap shows the English text.
 */
import englishShell from "../../messages/en/shell.json";
import type { Locale } from "./config";

const english = { shell: englishShell };

export type Messages = typeof english;

interface MessageTree {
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
  const { default: shell } = await import("../../messages/km/shell.json");
  return withFallback(english, { shell }) as Messages;
}
