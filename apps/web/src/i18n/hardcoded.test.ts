/**
 * Finds English interface text written directly in the source, so it can move
 * to message files and new text cannot slip in (document/I18N_MASTER_PLAN.md,
 * step 1.2).
 *
 * `hardcoded-baseline.json` holds the number of findings still allowed in each
 * file. A file may only go down: raising a number means adding untranslatable
 * text. When text moves to message files, lower the number to match.
 *
 * This is a heuristic. It cannot see text from the API or the database, short
 * lowercase fragments, or strings built in unusual ways, so a zero here does
 * not replace checking the screens in Khmer.
 */
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL("../", import.meta.url));
const BASELINE = fileURLToPath(new URL("../../hardcoded-baseline.json", import.meta.url));

/** Files whose strings are never interface text. Each needs a reason. */
const EXCEPTED_FILES: Record<string, string> = {
  "app/assets/[id]/opengraph-image.tsx":
    "Draws a share image. Social sites fetch it without a cookie, so it has one language.",
  "app/opengraph-image.tsx": "Draws a share image, like the one for an asset.",
  "app/docs/studies/[id]/opengraph-image.tsx": "Draws a share image, like the one for an asset.",
  "app/docs/pages.ts":
    "Titles are keys of `docsNav`. The other names are ornament families and functions.",
  "lib/api/client.ts": "Errors for developers; the interface shows `errors.api.*` and marks them.",
  "lib/api/public.ts": "Errors for developers, like `client.ts`.",
  "lib/catalog.ts":
    "Describes the package's samples, which stay in English like all asset records.",
  "lib/errors.ts": "Builds the library's own English detail; the text is `errors.library.*`.",
  "lib/export.ts": "Errors for developers, shown as an English detail.",
  "lib/study-entries.ts": "Errors for developers.",
  "lib/studies.ts": "Errors for developers.",
  "i18n/config.ts": "Names each language in that language, the same in every translation.",
  "lib/snippets.ts": "Generates code samples, which stay in English.",
  "lib/workflow/importArtwork.ts":
    "Writes one finding in the SVG importer's words; the text for its code is in `svgImport`.",
  "lib/theme.ts": "Holds an inline script, not text.",
};

/** Names and units that are the same in every language (document 17, "Keep unchanged"). */
const UNCHANGED =
  /\b(KhmerCanvas|Kbach Khmer|kbach-khmer|MEAKEA|JavaScript|TypeScript|HTML|SVG|PNG|CSS|API|React|Vue|SHA-256|viewBox|px|KB|MB)\b/g;

/** A file name alone, such as the title of a code example. */
const FILE_NAME = /^[\w-]+\.[a-z]+$/;

/** A code name alone, such as `renderBorder` as a heading in the reference. */
const CODE_NAME = /^[a-z]+(?:[A-Z][a-z]+)+$/;

/** JSX attributes and object properties that hold visible or spoken text. */
const TEXT_NAMES = new Set([
  "alt",
  "aria-description",
  "aria-label",
  "description",
  "detail",
  "fix",
  "heading",
  "help",
  "label",
  "message",
  "placeholder",
  "reason",
  "summary",
  "text",
  "title",
]);

/** Elements whose content is code. */
const CODE_TAGS = new Set(["code", "kbd", "pre", "script", "style"]);

/** Helpers that take class names, not text. */
const CLASS_HELPERS = new Set(["cx", "buttonClass", "badgeClass"]);

interface Finding {
  readonly line: number;
  readonly text: string;
}

const hasWords = (text: string) =>
  !FILE_NAME.test(text.trim()) &&
  !CODE_NAME.test(text.trim()) &&
  /[A-Za-z]{2,}/.test(text.replace(/&#?\w+;/g, " ").replace(UNCHANGED, " "));

/** Starts like a sentence or label ("Draft", "Save draft"), or reads like prose. */
function looksLikeText(text: string, allowOneWord: boolean): boolean {
  const value = text.trim();
  if (!hasWords(value)) return false;
  if (/^[“"]?[A-Z][a-z]*['’]?[a-z]*$/.test(value)) return allowOneWord && value.length > 1;
  if (/^[“"]?[A-Z][a-z']*[ ,:.…—]/.test(value)) return true;
  return /[a-z]+ [a-z]+ [a-z]+.*[.?!…]$/s.test(value);
}

/** The literal's text, with `{}` where a template inserts a value. */
function literalText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join("");
  }
  return null;
}

const isComparison = (node: ts.Node) =>
  ts.isBinaryExpression(node) &&
  [
    ts.SyntaxKind.EqualsEqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ts.SyntaxKind.InKeyword,
  ].includes(node.operatorToken.kind);

function nameOf(node: ts.JsxAttribute | ts.PropertyAssignment): string {
  return ts.isStringLiteral(node.name) ? node.name.text : node.name.getText();
}

export function findHardcodedText(fileName: string, source: string): Finding[] {
  const file = ts.createSourceFile(
    fileName,
    source,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const findings: Finding[] = [];
  const add = (node: ts.Node, text: string) =>
    findings.push({
      line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
      text: text.trim().replace(/\s+/g, " "),
    });

  /**
   * `shown`: the value is displayed, so any word counts.
   * `argument`: a call argument, where one capitalized word is usually a name.
   */
  function visit(node: ts.Node, context: "shown" | "argument" | "other"): void {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return;

    if (ts.isJsxText(node)) {
      if (hasWords(node.text)) add(node, node.text);
      return;
    }
    if (ts.isJsxElement(node)) {
      visit(node.openingElement, "other");
      if (CODE_TAGS.has(node.openingElement.tagName.getText(file))) return;
      for (const child of node.children) visit(child, "shown");
      return;
    }
    if (ts.isJsxAttribute(node)) {
      const name = nameOf(node);
      // `also` lists message files.
      if (name === "className" || name === "class" || name === "also") return;
      if (node.initializer) visit(node.initializer, TEXT_NAMES.has(name) ? "shown" : "argument");
      return;
    }
    if (ts.isPropertyAssignment(node)) {
      if (nameOf(node) === "className") return;
      visit(node.initializer, TEXT_NAMES.has(nameOf(node)) ? "shown" : "other");
      return;
    }
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      if (CLASS_HELPERS.has(node.expression.getText(file))) return;
      // For developers and logs. The interface shows a text for the error's code.
      if (ts.isNewExpression(node) && /Error$/.test(node.expression.getText(file))) return;
      visit(node.expression, "other");
      for (const argument of node.arguments ?? []) visit(argument, "argument");
      return;
    }
    if (ts.isConditionalExpression(node)) {
      visit(node.condition, "argument");
      visit(node.whenTrue, context);
      visit(node.whenFalse, context);
      return;
    }
    if (ts.isBinaryExpression(node)) {
      const inner = isComparison(node) ? "argument" : context;
      // In `ready && "Done"` only the right side is displayed.
      const guard = node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken;
      visit(node.left, guard ? "argument" : inner);
      visit(node.right, inner);
      return;
    }
    if (ts.isCaseClause(node)) {
      for (const statement of node.statements) visit(statement, "other");
      return;
    }
    if (ts.isElementAccessExpression(node)) {
      visit(node.expression, "other");
      return;
    }

    const text = literalText(node);
    if (text !== null) {
      const found =
        context === "shown" ? hasWords(text) : looksLikeText(text, context !== "argument");
      if (found) add(node, text);
      if (ts.isTemplateExpression(node)) {
        // `${count === 1 ? "problem" : "problems"}` is part of the same sentence.
        for (const span of node.templateSpans) visit(span.expression, "other");
      }
      return;
    }

    const wrapper =
      ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node);
    ts.forEachChild(node, (child) => visit(child, wrapper ? context : "other"));
  }

  visit(file, "other");
  return findings;
}

function scanSource(): Map<string, Finding[]> {
  const result = new Map<string, Finding[]>();
  const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => /\.tsx?$/.test(path) && !/\.(test|d)\.tsx?$/.test(path))
    .filter((path) => !(path in EXCEPTED_FILES))
    .sort();
  for (const path of files) {
    const findings = findHardcodedText(path, readFileSync(`${SRC}${path}`, "utf8"));
    if (findings.length > 0) result.set(path, findings);
  }
  return result;
}

const found = (source: string) => findHardcodedText("Sample.tsx", source).map(({ text }) => text);

describe("finding hard-coded interface text", () => {
  it.each([
    ["JSX text", `const a = <h1>Page not found</h1>;`, "Page not found"],
    ["one lowercase word in JSX", `const a = <p>or</p>;`, "or"],
    ["a spoken label", `const a = <nav aria-label="Main" />;`, "Main"],
    ["a displayed condition", `const a = <b>{busy ? "Saving" : null}</b>;`, "Saving"],
    ["a displayed guard", `const a = <b>{busy && "saving"}</b>;`, "saving"],
    ["a condition in a label", `const a = <a title={open ? "Close" : x} />;`, "Close"],
    ["a label map", `const LABEL = { draft: "Draft" };`, "Draft"],
    ["a text property", `const link = { label: "docs" };`, "docs"],
    ["a sentence in a call", `setError("Choose a file.");`, "Choose a file."],
    ["a sentence with values", "const a = `Page ${page} of ${total}`;", "Page {} of {}"],
    ["text after a brand name", `const a = <p>KhmerCanvas home</p>;`, "KhmerCanvas home"],
  ])("reports %s", (_, source, text) => {
    expect(found(source)).toEqual([text]);
  });

  it.each([
    ["class names", `const a = <p className="Grid gap" />; cx("Text one two three.");`],
    ["comparisons", `if (event.key === "Escape") close();`],
    ["cases", `switch (key) { case "Enter": break; }`],
    ["code elements", `const a = <code>pnpm install</code>;`],
    ["message keys", `const a = <p>{t("catalog.empty.title")}</p>;`],
    ["types", `type Key = "Draft"; const a = b as "Draft";`],
    ["imports and links", `import a from "./Foo"; const b = <a href="/catalog" />;`],
    ["brand names", `const a = <b>KhmerCanvas</b>;`],
    ["units and file names", `const a = <b title="main.js">{size} px</b>;`],
    ["code names", `const a = <h2>renderBorder</h2>;`],
    ["Khmer text and symbols", `const a = <b title="ខ្មែរ">· &nbsp;→</b>;`],
  ])("ignores %s", (_, source) => {
    expect(found(source)).toEqual([]);
  });
});

describe("hard-coded interface text in this website", () => {
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8")) as Record<string, number>;
  const scan = scanSource();

  it("does not grow", () => {
    const grown = [...scan]
      .filter(([path, findings]) => findings.length > (baseline[path] ?? 0))
      .map(
        ([path, findings]) =>
          `${path}: ${findings.length} found, ${baseline[path] ?? 0} allowed. ` +
          `Move new text to a message file. All findings:\n` +
          findings.map(({ line, text }) => `  ${line}: ${text}`).join("\n"),
      );
    expect(grown.join("\n\n")).toBe("");
  });

  it("has an up-to-date baseline", () => {
    const outdated = Object.entries(baseline)
      .map(([path, allowed]) => ({ path, allowed, actual: scan.get(path)?.length ?? 0 }))
      .filter(({ allowed, actual }) => actual < allowed)
      .map(({ path, allowed, actual }) =>
        actual === 0
          ? `${path}: remove this line from hardcoded-baseline.json (was ${allowed})`
          : `${path}: lower ${allowed} to ${actual} in hardcoded-baseline.json`,
      );
    expect(outdated).toEqual([]);
  });
});
