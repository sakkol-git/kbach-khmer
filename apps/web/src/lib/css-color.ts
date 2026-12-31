/**
 * Reads a color the way it is copied out of a stylesheet or a design tool, such
 * as `rgb(139 94 52)`, Tailwind's `oklch(…)` or `--brand: #8b5e34;`. The library
 * takes `#RRGGBB` only, so the browser converts it.
 */

/** Names and functions that say a color by themselves; `var()` and the like depend on a page. */
const COLOR =
  /^(?:#[0-9a-f]+|(?:rgb|hsl)a?\([^()]+\)|(?:hwb|(?:ok)?(?:lab|lch)|color)\([^()]+\)|[a-z]+)$/i;

/** A computed `color(srgb r g b)` as hex, or `null` for one that lets the page through. */
export function srgbToHex(computed: string): string | null {
  const [red, green, blue, alpha = 1] =
    /^color\(srgb ([^)]+)\)$/
      .exec(computed)?.[1]
      ?.split(/[\s/]+/)
      .map(Number) ?? [];
  if (red === undefined || green === undefined || blue === undefined || alpha !== 1) return null;
  if (![red, green, blue].every(Number.isFinite)) return null;
  // A screen color outside sRGB comes back below 0 or above 1.
  const digits = [red, green, blue].map((part) =>
    Math.round(Math.min(1, Math.max(0, part)) * 255)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${digits.join("")}`;
}

/** The color in what was typed or pasted, without the property name in front of it. */
export function colorText(text: string): string | null {
  const value = text
    .replace(/^\s*[\w-]+\s*:/, "")
    .replace(/;\s*$/, "")
    .trim();
  return COLOR.test(value) && !/^currentcolor$/i.test(value) ? value : null;
}

/** `#rrggbb` for any solid CSS color, or `null`. Runs in the browser only. */
export function cssColorToHex(text: string): string | null {
  const value = colorText(text);
  if (value === null || !CSS.supports("color", value)) return null;
  const probe = document.createElement("span");
  // Mixed with itself, every kind of color is computed as `color(srgb …)`.
  probe.style.color = `color-mix(in srgb, ${value}, ${value})`;
  if (probe.style.color === "") return null;
  probe.hidden = true;
  document.body.append(probe);
  const hex = srgbToHex(getComputedStyle(probe).color);
  probe.remove();
  return hex;
}
