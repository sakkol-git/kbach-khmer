import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderPattern } from "kbach-khmer";
import { publicEntry } from "./api/public";
import { entryDrawing, entryRepeat, patternFill } from "./artwork";
import type { CatalogEntry, PatternEntry } from "./catalog";
import { DRAWING_FILES, drawingFile } from "./drawing-files";
import { lineDrawingSvg } from "./drawing-view";
import { PATTERNS, packagePatternFromSource } from "./patterns";
import { sizeFromParams } from "./playground-link";
import {
  cssSnippet,
  javascriptSnippet,
  reactSnippet,
  saveRepeatSnippet,
  serverRepeatReactSnippet,
  serverRepeatSnippet,
  serverRepeatVueSnippet,
  vueSnippet,
} from "./snippets";
import { suggestId } from "./workflow/model";

const [study] = PATTERNS;
if (!study) throw new Error("The package has no pattern.");
const { asset, record } = study;

const recorded = JSON.parse(
  readFileSync(new URL("./api/recorded/public-asset.json", import.meta.url), "utf8"),
) as Record<string, unknown>;

/** The API's answer for a published pattern. */
const answer = { ...recorded, id: asset.id, kind: "repeating-pattern", purpose: null, asset };

function published(): PatternEntry {
  const entry = publicEntry(answer);
  if (entry.kind !== "pattern") throw new Error("not a pattern");
  return entry;
}
const net = published();

const settings = { color: "#123abc", motifSize: 80 };

describe("a pattern in the catalog", () => {
  it("is read from the API's answer", () => {
    expect(net).toMatchObject({ id: asset.id, kind: "pattern", category: "pattern" });
    expect(() => publicEntry({ ...answer, id: "another-pattern" })).toThrow();
    expect(() => publicEntry({ ...answer, asset: { ...asset, shapes: [] } })).toThrow();
  });

  it("repeats both ways", () => {
    expect(entryRepeat(net)).toBe("area");
    expect(patternFill(net, "#123abc")).toMatchObject({
      backgroundRepeat: "repeat",
      "--unit-fit": 1,
    });
  });

  it("has every drawing file, with an area as its preview", () => {
    for (const file of DRAWING_FILES) expect(drawingFile(net, file)).toMatch(/^<svg /);
    const preview = drawingFile(net, "preview.svg");
    expect(preview).toContain('width="600"');
    expect(preview).toContain('height="210"');
  });

  it("draws the wall's lines without point markers when they would run together", () => {
    const lines = (side: number) =>
      lineDrawingSvg(entryDrawing(net), { repeat: "area", height: side });
    expect(drawingFile(net, "lines.svg")).not.toContain("stroke-linecap");
    expect(lines(240)).toContain("stroke-linecap");
  });

  it("previews one repeat when an area would be too large a file", () => {
    const crowded: CatalogEntry = {
      ...net,
      asset: {
        ...asset,
        repeatUnit: { width: 1000, height: 10 },
        motifSize: { default: 16, min: 16, max: 256 },
        shapes: Array.from({ length: 20 }, () => ({
          type: "rect",
          x: 0,
          y: 0,
          width: 5,
          height: 5,
        })),
      },
    };
    expect(drawingFile(crowded, "preview.svg")).toContain('width="16"');
  });

  it("reads a size from a link within the pattern's own range", () => {
    expect(sizeFromParams(new URLSearchParams("size=100"), net)).toBe(100);
    expect(sizeFromParams(new URLSearchParams("size=1000"), net)).toBe(asset.motifSize.default);
  });

  it("knows its study in the package", () => {
    expect(packagePatternFromSource(record.sourceSha256)?.importPath).toBe(record.importPath);
    expect(packagePatternFromSource(undefined)).toBeNull();
  });
});

describe("code for a pattern", () => {
  const { importPath, exportName } = record;
  const importable = { kind: "pattern", importPath, exportName } as const;
  const url = "https://api.example/api/public/assets/some-pattern";

  it.each([
    ["JavaScript", javascriptSnippet(importable, settings)],
    ["Vue", vueSnippet(importable, settings)],
    ["React", reactSnippet(importable, settings)],
    ["JavaScript from the server", serverRepeatSnippet("pattern", url, settings)],
    ["Vue from the server", serverRepeatVueSnippet("pattern", url, settings)],
    ["React from the server", serverRepeatReactSnippet("pattern", url, settings)],
    ["Node.js", saveRepeatSnippet("pattern", url, settings)],
  ])("%s draws a background and leaves the element's height and content", (_name, code) => {
    expect(code).toContain(`import { renderPattern } from "kbach-khmer";`);
    expect(code).toContain(`color: "#123abc"`);
    expect(code).toContain("motifSize: 80");
    expect(code).not.toMatch(/height|aria-hidden|border/i);
  });

  it("keeps a component's content on the page while the pattern loads", () => {
    expect(serverRepeatReactSnippet("pattern", url, settings)).toContain("{children}");
    expect(serverRepeatReactSnippet("pattern", url, settings)).not.toContain("return null");
    expect(serverRepeatVueSnippet("pattern", url, settings)).toContain("<slot />");
    expect(serverRepeatVueSnippet("pattern", url, settings)).not.toContain("v-if");
  });

  it("CSS repeats both ways", () => {
    const css = cssSnippet(renderPattern(asset, settings));
    expect(css).toContain(".page-pattern {");
    expect(css).toContain("background-repeat: repeat;");
  });
});

describe("a pattern in Studio", () => {
  it("gets an ID that says what it is, once", () => {
    expect(suggestId("Jasmine net", "repeating-pattern")).toBe("jasmine-net-pattern");
    expect(suggestId("Jasmine net pattern", "repeating-pattern")).toBe("jasmine-net-pattern");
  });
});
