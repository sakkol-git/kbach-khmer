/**
 * Minimal syntax coloring for the short samples on this site: JavaScript, JSX,
 * Vue, HTML, CSS and shell. It only splits text into pieces and never changes
 * it, so a copied sample is always exact.
 */
export type TokenKind = "comment" | "string" | "keyword" | "number" | "tag";

export interface Token {
  readonly text: string;
  readonly kind?: TokenKind;
}

/** Longer code, such as a detailed exported SVG, stays plain to keep the page fast. */
const MAX_LENGTH = 10_000;

// The first alternative that matches wins, so quotes inside comments and
// slashes inside strings are left alone.
const PATTERN = new RegExp(
  [
    String.raw`(?<comment>\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|\/\/[^\n]*|^# [^\n]*)`,
    String.raw`(?<string>"[^"\n]*"|'[^'\n]*'|\x60[^\x60]*\x60)`,
    String.raw`(?<tag><\/?[A-Za-z][\w-]*|\/?>(?=\s|$))`,
    String.raw`(?<keyword>(?<![\w$.-])(?:import|export|from|const|let|function|return|new|try|catch|if|else|instanceof|await|async|null|true|false)(?![\w$-]))`,
    String.raw`(?<number>(?<![\w$#.-])\d+(?:\.\d+)?(?:px)?(?![\w$-]))`,
  ].join("|"),
  "gm",
);

const KINDS: readonly TokenKind[] = ["comment", "string", "keyword", "number", "tag"];

export function highlight(code: string): readonly Token[] {
  if (code.length > MAX_LENGTH) return [{ text: code }];
  const tokens: Token[] = [];
  let end = 0;
  for (const match of code.matchAll(PATTERN)) {
    if (match.index > end) tokens.push({ text: code.slice(end, match.index) });
    const kind = KINDS.find((name) => match.groups?.[name] !== undefined);
    tokens.push(kind ? { text: match[0], kind } : { text: match[0] });
    end = match.index + match[0].length;
  }
  if (end < code.length) tokens.push({ text: code.slice(end) });
  return tokens;
}
