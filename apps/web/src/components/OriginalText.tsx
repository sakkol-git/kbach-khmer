import { khmerParts, langOf } from "../lib/claims";

/**
 * Text that a person or the API wrote. It is never translated, only marked with its language, so
 * that it gets the right font and a screen reader the right voice.
 */
export function OriginalText({ children }: { readonly children: string }) {
  const lang = langOf(children) ?? "en";
  return (
    <span lang={lang} className="whitespace-pre-wrap">
      {lang === "km"
        ? children
        : khmerParts(children).map((part, index) =>
            index % 2 ? (
              <span key={index} lang="km">
                {part}
              </span>
            ) : (
              part
            ),
          )}
    </span>
  );
}
