#!/usr/bin/env node
/**
 * Check that the website only uses values from design/tokens.css: the seven
 * text roles, the 4px spacing steps, two control heights, two corners, and the
 * named colors, shadows and durations. Exits with code 1 if anything else is found.
 *
 * Usage: node design/check-values.mjs
 *
 * A line that really needs another value (paper white, print) says why in a
 * `design-ok: reason` comment on the same line.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/** Spacing steps of `--space-*`, as Tailwind writes them. */
const STEPS = "0|px|0\\.5|1|2|3|4|5|6|8|10|12|16|20|24|auto|gutter|header";
const SPACING =
  "(?:p|px|py|pt|pb|pl|pr|ps|pe|m|mx|my|mt|mb|ml|mr|ms|me|gap(?!-[xy]-)|gap-x|gap-y|space-x|space-y|scroll-mt|scroll-mb)";

/** [class pattern, what to use instead]. Matched against one class without its variants. */
const CLASS_RULES = [
  [/^text-(?:xs|sm|base|lg|\d?xl)$|^text-\[/, "one of the seven text roles, e.g. text-body"],
  [/^(?:leading-(?!none$)|tracking-)/, "a text role, which sets line height and letter spacing"],
  [/^font-(?:thin|extralight|light|bold|extrabold|black)$|^font-\[/, "normal, medium or semibold"],
  [
    /^rounded(?:-(?!(?:[trblse]{1,2}-)?(?:control|panel|full|none)$).*)?$/,
    "rounded-control or rounded-panel",
  ],
  [/^shadow(?:-(?!float$|none$).*)?$/, "shadow-float, and only on things that float"],
  [/^duration-(?!\(--duration-)/, "duration-(--duration-...)"],
  [new RegExp(`^${SPACING}-(?!(?:${STEPS})$)`), "a step of the 4px spacing scale"],
  [/^(?:min-h|size)-(?:7|8\.5|9|10|11|12|13|14)$/, "control or control-compact"],
  [/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/i, "a color token"],
];

/** [property, allowed value, what to use instead] for CSS declarations. */
const LENGTH = /(?<![\w.#-])-?\d*\.?\d+(?:rem|px|em|vw|vh)\b/;
const CSS_RULES = [
  [/^font-size$/, /^(?:var\(--text-[\w-]+\)|max\([\d.]+em, var\(--text-caption\)\))$/, "--text-*"],
  [/^letter-spacing$/, /^(?:0|var\(--tracking-[\w-]+\))$/, "--tracking-*"],
  [/^line-height$/, /^var\(--leading-[\w-]+\)$/, "--leading-*"],
  [/^font-weight$/, /^var\(--weight-[\w-]+\)$/, "--weight-*"],
];
const SPACING_PROPERTY = /^(?:padding|margin|gap|row-gap|column-gap|scroll-margin)(?:-[\w-]+)?$/;

/** The words of every quoted string on a line. Prettier keeps class lists on one line. */
function classWords(line) {
  return [...line.matchAll(/(["'`])((?:(?!\1).)*)\1/g)].flatMap(([, , text]) =>
    text.split(/[\s${}]+/),
  );
}

/** `sm:hover:-mt-2!` -> `mt-2`. Brackets and parentheses may contain colons. */
function bare(word) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < word.length; i += 1) {
    if ("[(".includes(word[i])) depth += 1;
    else if ("])".includes(word[i])) depth -= 1;
    else if (word[i] === ":" && depth === 0) start = i + 1;
  }
  return word.slice(start).replace(/^[!-]/, "").replace(/!$/, "");
}

export function checkClasses(source) {
  const problems = [];
  source.split("\n").forEach((line, index) => {
    if (/design-ok: [^\s*]/.test(line) || /^\s*(?:\/\/|\*|\/\*|import )/.test(line)) return;
    for (const word of classWords(line)) {
      const name = bare(word);
      const rule = CLASS_RULES.find(([pattern]) => pattern.test(name));
      // A bare hex color outside a class is artwork data, not interface color.
      if (!rule || (rule[1] === "a color token" && !/[-[]/.test(name.split("#")[0]))) continue;
      problems.push({ line: index + 1, found: word, use: rule[1] });
    }
    const inline = /\b(fontSize|letterSpacing|lineHeight|borderRadius|boxShadow)\s*:/.exec(line);
    if (inline) problems.push({ line: index + 1, found: inline[1], use: "a class with a token" });
  });
  return problems;
}

export function checkCss(source) {
  const problems = [];
  // Keep line numbers: comments become spaces, except the ones that allow a value.
  const text = source.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    /design-ok: [^\s*]/.test(comment) ? comment : comment.replace(/[^\n]/g, " "),
  );
  for (const match of text.matchAll(/([\w-]+)\s*:\s*([^;{}]+);([^\n]*)/g)) {
    const [, property, raw, rest] = match;
    if (property.startsWith("--") && !/#[0-9a-f]{3,8}\b/i.test(raw)) continue;
    if (/design-ok: [^\s*]/.test(rest)) continue;
    const value = raw.replace(/\s+/g, " ").replace("!important", "").trim();
    const line = text.slice(0, match.index).split("\n").length;
    const report = (use) => problems.push({ line, found: `${property}: ${value}`, use });

    const rule = CSS_RULES.find(([pattern]) => pattern.test(property));
    if (rule && !rule[1].test(value)) report(rule[2]);
    if (/radius$/.test(property) && LENGTH.test(value))
      report("--radius-control or --radius-panel");
    // Hairlines (1px) line edges up; code padding follows its own text size.
    if (SPACING_PROPERTY.test(property) && LENGTH.test(value.replace(/-?\b1px\b|[\d.]+em\b/g, "")))
      report("--space-*");
    if (/^(?:transition|animation)/.test(property) && /\b(?!0m?s\b)[\d.]+m?s\b/.test(value))
      report("--duration-*");
    if (/#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/i.test(value)) report("a color token");
  }
  return problems;
}

function files(folder) {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.(?:tsx?|css)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => !/\.test\.tsx?$/.test(path))
    .sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  // Images drawn by next/og cannot read CSS, so this file repeats a few values.
  const skipped = [join("lib", "share-image.tsx")];
  let count = 0;
  const paths = files(join(root, "apps/web/src")).filter(
    (path) => !skipped.some((name) => path.endsWith(name)),
  );
  for (const path of paths) {
    const source = readFileSync(path, "utf8");
    const problems = path.endsWith(".css") ? checkCss(source) : checkClasses(source);
    count += problems.length;
    for (const { line, found, use } of problems)
      console.error(`${relative(root, path)}:${line}  ${found}  ->  use ${use}`);
  }
  if (count > 0) {
    console.error(`\n${count} hand-typed value(s). The allowed values are in design/tokens.css.`);
    process.exit(1);
  }
  console.log(`Only design tokens are used in ${paths.length} website files.`);
}
