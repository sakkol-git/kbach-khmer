import { highlight, type TokenKind } from "../lib/highlight";

const TONES: Record<TokenKind, string> = {
  comment: "text-fg-muted",
  string: "",
  keyword: "font-semibold",
  number: "",
  tag: "font-semibold",
};

/** Code text with weight and tone, not color: only artwork is colored. The text is unchanged,
    also when the browser translates the page. */
export function Code({ children }: { readonly children: string }) {
  return (
    <code lang="en" translate="no">
      {highlight(children).map((token, index) =>
        token.kind && TONES[token.kind] ? (
          <span key={index} className={TONES[token.kind]}>
            {token.text}
          </span>
        ) : (
          token.text
        ),
      )}
    </code>
  );
}
