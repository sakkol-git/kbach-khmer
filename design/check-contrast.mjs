#!/usr/bin/env node
/**
 * Check WCAG 2.x contrast for the semantic color pairs in design/tokens.css,
 * in both the light and dark themes. Exits with code 1 if any pair fails.
 *
 * Usage: node design/check-contrast.mjs
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "tokens.css"), "utf8");

/** Read `--name-N: #hex;` declarations from the first block matching `selector {`. */
function readScales(selector) {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`Block ${selector} not found`);
  const end = css.indexOf("}", start);
  const values = {};
  for (const [, name, hex] of css
    .slice(start, end)
    .matchAll(/--([a-z]+-\d+):\s*(#[0-9a-f]{6});/g)) {
    values[name] = hex;
  }
  return values;
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio, purpose]
// 4.5 = normal text (WCAG 1.4.3 AA); 3 = UI components and focus (WCAG 1.4.11).
const PAIRS = [
  ["neutral-12", "neutral-1", 4.5, "body text on page"],
  ["neutral-12", "neutral-2", 4.5, "body text on surface / canvas"],
  ["neutral-12", "neutral-3", 4.5, "body text on raised card (dark) / fill"],
  ["neutral-12", "neutral-6", 4.5, "text on selected segment (dark)"],
  ["neutral-11", "neutral-1", 4.5, "muted text on page"],
  ["neutral-11", "neutral-2", 4.5, "muted text on surface"],
  ["neutral-11", "neutral-3", 4.5, "muted text on fill"],
  ["neutral-11", "neutral-5", 4.5, "muted text on fill (dark)"],
  ["neutral-12", "neutral-7", 4.5, "text on pressed control (dark)"],
  ["neutral-1", "neutral-12", 4.5, "button text on ink"],
  // The hover ink is mixed between steps 12 and 1 and stays darker than step 11.
  ["neutral-1", "neutral-11", 4.5, "button text on ink hover, at least"],
  ["#ffffff", "danger-9", 4.5, "button text on danger"],
  ["danger-11", "neutral-1", 4.5, "error text on page"],
  ["danger-11", "danger-3", 4.5, "error text on danger-subtle"],
  ["success-11", "success-3", 4.5, "success text on success-subtle"],
  ["warning-11", "warning-3", 4.5, "warning text on warning-subtle"],
  ["neutral-9", "neutral-1", 3, "input border on page"],
  ["neutral-9", "neutral-2", 3, "input border on surface"],
  ["neutral-12", "neutral-1", 3, "focus ring on page"],
  ["neutral-12", "neutral-2", 3, "focus ring on surface"],
];

let failures = 0;

// The dark scales appear twice (explicit [data-theme="dark"] and the
// prefers-color-scheme media query). They must stay identical.
const explicitDark = JSON.stringify(readScales('[data-theme="dark"]'));
const mediaDark = JSON.stringify(readScales(':root:not([data-theme="light"])'));
if (explicitDark !== mediaDark) {
  failures += 1;
  console.log('FAIL  [data-theme="dark"] and prefers-color-scheme dark scales differ');
} else {
  console.log('pass  [data-theme="dark"] and prefers-color-scheme dark scales match');
}

for (const [theme, selector] of [
  ["light", ':root,\n[data-theme="light"]'],
  ["dark", '[data-theme="dark"]'],
]) {
  const scales = readScales(selector);
  const color = (token) => (token.startsWith("#") ? token : scales[token]);
  console.log(`\n${theme} theme`);
  for (const [fg, bg, min, purpose] of PAIRS) {
    const ratio = contrast(color(fg), color(bg));
    const ok = ratio >= min;
    if (!ok) failures += 1;
    console.log(
      `  ${ok ? "pass" : "FAIL"}  ${ratio.toFixed(2).padStart(5)} (min ${min})  ${fg} on ${bg}: ${purpose}`,
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} contrast check(s) failed.`);
  process.exit(1);
}
console.log("\nAll contrast checks passed.");
