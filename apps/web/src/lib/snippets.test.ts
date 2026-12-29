import { describe, expect, it } from "vitest";
import { renderBorder, renderIcon } from "kbach-khmer";
import { findEntry } from "./catalog";
import {
  cssSnippet,
  iconAccessibilitySnippet,
  iconJavascriptSnippet,
  javascriptSnippet,
  reactSnippet,
  serverBorderReactSnippet,
  serverBorderSnippet,
  serverBorderVueSnippet,
  saveBorderSnippet,
  serverIconSnippet,
  vueSnippet,
} from "./snippets";

const entry = findEntry("dev-stepped-border");
if (entry?.kind !== "border") throw new Error("border fixture missing from catalog");
const doorway = findEntry("dev-doorway");
const tile = findEntry("dev-woven-tile");
if (doorway?.kind !== "icon" || tile?.kind !== "icon") throw new Error("icon fixture missing");
const settings = { color: "#123abc", motifSize: 40.5 };

describe("code snippets", () => {
  it.each([
    ["JavaScript", javascriptSnippet],
    ["Vue", vueSnippet],
    ["React", reactSnippet],
  ])("%s snippet uses the entry's import and current settings", (_name, snippet) => {
    const code = snippet(entry, settings);
    expect(code).toContain(
      `import { devSteppedBorder } from "kbach-khmer/fixtures/dev-stepped-border";`,
    );
    expect(code).toContain(`color: "#123abc"`);
    expect(code).toContain("motifSize: 40.5");
    expect(code).toContain("aria-hidden");
  });

  it("CSS snippet reproduces the rendered declarations", () => {
    const render = renderBorder(entry.asset, settings);
    const css = cssSnippet(render);
    expect(css).toContain(".page-border {");
    expect(css).toContain(`background-size: ${render.backgroundSize};`);
    expect(css).toContain("background-repeat: repeat-x;");
    expect(css).toContain(`background-image: ${render.backgroundImage};`);
    expect(css).toContain(`height: ${render.height};`);
  });

  it("icon JavaScript snippet uses the entry's import, current size and color", () => {
    const code = iconJavascriptSnippet(doorway, { size: 32, color: "#123abc" });
    expect(code).toContain(`import { renderIcon } from "kbach-khmer";`);
    expect(code).toContain(`import { devDoorway } from "kbach-khmer/fixtures/dev-doorway";`);
    expect(code).toContain(`renderIcon(devDoorway, { size: 32, color: "#123abc" })`);
    expect(code).toContain(`setAttribute("aria-label", "Open")`);
    expect(iconJavascriptSnippet(tile, { size: 24, color: "#000000" })).toContain(
      `aria-hidden="true"`,
    );
  });

  it("icon accessibility snippet embeds the exported SVG, hidden, in a link and a named button", () => {
    const { svg } = renderIcon(doorway.asset, { size: 24 });
    const html = iconAccessibilitySnippet(doorway, svg);
    expect(html.split(svg)).toHaveLength(3);
    expect(svg).toContain(`aria-hidden="true"`);
    expect(html).toContain(`<button type="button" aria-label="Open">`);
    const decorative = iconAccessibilitySnippet(tile, renderIcon(tile.asset).svg);
    expect(decorative).toContain("This icon is decorative");
  });

  it("server snippets load the piece, then draw it with the current settings", () => {
    const url = "https://api.example/api/public/assets/some-piece";
    for (const snippet of [
      serverBorderSnippet,
      serverBorderVueSnippet,
      serverBorderReactSnippet,
      saveBorderSnippet,
    ]) {
      const code = snippet(url, settings);
      expect(code).toContain(`import { renderBorder } from "kbach-khmer";`);
      expect(code).toContain(`await fetch("${url}")`);
      expect(code).toContain(`color: "#123abc"`);
      expect(code).toContain("motifSize: 40.5");
    }
    const icon = serverIconSnippet(url, doorway, { size: 32, color: "#123abc" });
    expect(icon).toContain(`await fetch("${url}")`);
    expect(icon).toContain(`renderIcon(asset, { size: 32, color: "#123abc" })`);
  });
});
