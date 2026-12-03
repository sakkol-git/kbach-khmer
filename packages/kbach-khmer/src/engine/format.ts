/**
 * Deterministic serialization helpers. Output must be byte-identical for the
 * same asset revision and options, on any JavaScript runtime.
 */

const DECIMAL_PLACES = 4;
const FACTOR = 10 ** DECIMAL_PLACES;

/**
 * Format a finite number for SVG/CSS output: at most four decimal places, no
 * trailing zeros, no exponent notation and no negative zero.
 */
export function formatNumber(value: number): string {
  const rounded = Math.round(value * FACTOR) / FACTOR;
  if (Object.is(rounded, -0) || rounded === 0) return "0";
  // Values are bounded by TECHNICAL_LIMITS, so String() never uses exponent
  // notation here (that only happens below 1e-6 or at 1e21 and above).
  return String(rounded);
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

/** Escape text for use inside a double-quoted XML attribute value. */
export function escapeXmlAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => XML_ESCAPES[ch] ?? ch);
}

/**
 * Encode SVG markup as a self-contained CSS `url("data:...")` value.
 * `encodeURIComponent` escapes `"`, `\`, whitespace and `#`, so the result
 * is safe inside a double-quoted CSS url() and inside an HTML style attribute.
 */
export function toCssDataUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
