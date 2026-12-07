/** Parsing of SVG numbers, lengths and colors. Pure functions. */

const NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

/** A plain SVG number, or `null`. */
export function parseNumber(text: string): number | null {
  const value = text.trim();
  if (!NUMBER.test(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export type LengthResult = { ok: true; value: number } | { ok: false; reason: "unit" | "invalid" };

/** A length in user units: a plain number or a `px` value. Other units are refused. */
export function parseLength(text: string): LengthResult {
  const value = text.trim();
  const px = /^(.*?)px$/i.exec(value);
  const n = parseNumber(px ? (px[1] ?? "") : value);
  if (n !== null) return { ok: true, value: n };
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?(%|[a-z]+)$/i.test(value)) {
    return { ok: false, reason: "unit" };
  }
  return { ok: false, reason: "invalid" };
}

/** A list of numbers separated by whitespace and/or commas (points, viewBox). */
export function parseNumberList(text: string): number[] | null {
  const trimmed = text.trim();
  if (trimmed === "") return [];
  const tokens = trimmed.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) ?? [];
  // Rebuild to make sure nothing but numbers and separators was present.
  const rest = trimmed
    .replace(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g, "")
    .replace(/[\s,]/g, "");
  if (rest !== "") return null;
  const numbers = tokens.map(Number);
  return numbers.every(Number.isFinite) ? numbers : null;
}

/** An opacity value: number or percentage, clamped to 0–1 like CSS. */
export function parseOpacity(text: string): number | null {
  const value = text.trim();
  const pct = /^(.*)%$/.exec(value);
  const n = parseNumber(pct ? (pct[1] ?? "") : value);
  if (n === null) return null;
  return Math.min(1, Math.max(0, pct ? n / 100 : n));
}

export type Paint =
  | { readonly kind: "none" }
  | { readonly kind: "color"; readonly hex: string; readonly alpha: number }
  | { readonly kind: "current-color" }
  | { readonly kind: "reference" }
  | { readonly kind: "unsupported"; readonly text: string };

/** The basic CSS color keywords. Other keywords are refused with a request for hex. */
const NAMED: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  silver: "#c0c0c0",
  gray: "#808080",
  grey: "#808080",
  maroon: "#800000",
  red: "#ff0000",
  purple: "#800080",
  fuchsia: "#ff00ff",
  green: "#008000",
  lime: "#00ff00",
  olive: "#808000",
  yellow: "#ffff00",
  navy: "#000080",
  blue: "#0000ff",
  teal: "#008080",
  aqua: "#00ffff",
};

function hex2(n: number): string {
  return Math.round(n).toString(16).padStart(2, "0");
}

/** Parse a `fill` or `stroke` value. */
export function parsePaint(text: string): Paint {
  const value = text.trim().toLowerCase();
  if (value === "none") return { kind: "none" };
  if (value === "transparent") return { kind: "color", hex: "#000000", alpha: 0 };
  if (value === "currentcolor") return { kind: "current-color" };
  if (value.includes("url(")) return { kind: "reference" };
  const named = NAMED[value];
  if (named) return { kind: "color", hex: named, alpha: 1 };
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])([0-9a-f])?$/.exec(value);
  if (short) {
    const [, r, g, b, a] = short;
    return {
      kind: "color",
      hex: `#${r}${r}${g}${g}${b}${b}`,
      alpha: a === undefined ? 1 : parseInt(a + a, 16) / 255,
    };
  }
  const long = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(value);
  if (long) {
    return {
      kind: "color",
      hex: `#${long[1]}`,
      alpha: long[2] === undefined ? 1 : parseInt(long[2], 16) / 255,
    };
  }
  const fn = /^rgba?\(\s*([^)]*)\)$/.exec(value);
  if (fn) {
    const parts = (fn[1] ?? "").split(/\s*[,/]\s*|\s+/).filter(Boolean);
    if (parts.length === 3 || parts.length === 4) {
      const channels = parts.slice(0, 3).map((part) => {
        const pct = /^(.*)%$/.exec(part);
        const n = parseNumber(pct ? (pct[1] ?? "") : part);
        if (n === null) return null;
        return Math.min(255, Math.max(0, pct ? (n * 255) / 100 : n));
      });
      const alpha = parts[3] === undefined ? 1 : parseOpacity(parts[3]);
      if (channels.every((c) => c !== null) && alpha !== null) {
        return {
          kind: "color",
          hex: `#${channels.map((c) => hex2(c as number)).join("")}`,
          alpha,
        };
      }
    }
  }
  return { kind: "unsupported", text: text.trim() };
}
