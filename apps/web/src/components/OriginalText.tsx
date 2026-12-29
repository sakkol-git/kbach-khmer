import { langOf } from "../lib/claims";

/** Text that a person or the API wrote. It is never translated, only marked with its language. */
export function OriginalText({ children }: { readonly children: string }) {
  return (
    <span lang={langOf(children) ?? "en"} className="whitespace-pre-wrap">
      {children}
    </span>
  );
}
