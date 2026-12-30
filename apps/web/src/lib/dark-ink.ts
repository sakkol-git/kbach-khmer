/**
 * Artwork colors on a dark page. The presets are deep, so on a dark ground they
 * almost disappear. There a piece is shown in a lighter version of its color:
 * the same hue, light enough to read. Only the picture changes. Code, copies
 * and downloads always keep the color that was chosen.
 */

type Triple = readonly [number, number, number];

/** OKLab lightness that reads well on the dark theme's grounds. */
const DARK_LIGHTNESS = 0.65;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** `#rrggbb` to OKLab: https://bottosson.github.io/posts/oklab/ */
function toOklab(hex: string): Triple {
  const channel = (start: number) => toLinear(parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r, g, b] = [channel(1), channel(3), channel(5)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab to linear RGB, which leaves 0 to 1 for a color the screen cannot show. */
function toRgb([lightness, a, b]: Triple): Triple {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** The color to show for `color` (`#rrggbb`) on a dark ground: itself when it is light enough. */
export function darkInk(color: string): string {
  const [lightness, a, b] = toOklab(color);
  if (lightness >= DARK_LIGHTNESS) return color;
  // Keep as much of the color's strength as the screen can show at this lightness.
  for (let strength = 1; ; strength -= 0.02) {
    const kept = Math.max(strength, 0);
    const rgb = toRgb([DARK_LIGHTNESS, a * kept, b * kept]);
    if (kept === 0 || rgb.every((c) => c >= 0 && c <= 1)) {
      const hex = (c: number) =>
        Math.round(Math.min(Math.max(fromLinear(c), 0), 1) * 255)
          .toString(16)
          .padStart(2, "0");
      return `#${rgb.map(hex).join("")}`;
    }
  }
}
