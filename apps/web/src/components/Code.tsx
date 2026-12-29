import { highlight, type TokenKind } from "../lib/highlight";

const COLORS: Record<TokenKind, string> = {
  comment: "text-fg-muted",
  string: "text-success-text",
  keyword: "text-accent-text",
  number: "text-warning-text",
  tag: "text-accent-text",
};

/** Code text with syntax colors. The text itself is unchanged. */
export function Code({ children }: { readonly children: string }) {
  return (
    <code>
      {highlight(children).map((token, index) =>
        token.kind ? (
          <span key={index} className={COLORS[token.kind]}>
            {token.text}
          </span>
        ) : (
          token.text
        ),
      )}
    </code>
  );
}
