import { describe, expect, it } from "vitest";
import { renderBorder, renderIcon, renderLoader } from "kbach-khmer";
import {
  cssSnippet,
  iconAccessibilitySnippet,
  iconJavascriptSnippet,
  iconReactSnippet,
  iconVueSnippet,
  javascriptSnippet,
  reactSnippet,
  saveRepeatSnippet,
  serverIconSnippet,
  serverRepeatReactSnippet,
  serverRepeatSnippet,
  serverRepeatVueSnippet,
  vueSnippet,
  textColorSvg,
  textColorBorderCss,
} from "./snippets";
import { LOADERS } from "./loaders";
import { STUDIES } from "./studies";
import { studyEntry } from "./study-entries";

const entry = studyEntry("phni-tes-border");
if (entry?.kind !== "border") throw new Error("border missing");
const decorative = studyEntry("romduol");
if (decorative?.kind !== "icon") throw new Error("icon missing");
const functional = { ...decorative, exampleAction: "Open" };
const settings = { color: "#123abc", motifSize: 40.5 };

describe("code snippets", () => {
  it.each([
    ["JavaScript", javascriptSnippet],
    ["Vue", vueSnippet],
    ["React", reactSnippet],
  ])("%s snippet uses the entry's import and current settings", (_name, snippet) => {
    const code = snippet(entry, settings);
    expect(code).toContain(`import { phniTesBorder } from "kbach-khmer/studies/phni-tes-border";`);
    expect(code).toContain(`color: "#123abc"`);
    expect(code).toContain("motifSize: 40.5");
    expect(code).toContain("aria-hidden");
  });

  it("CSS snippet reproduces the rendered declarations", () => {
    const render = renderBorder(entry.asset, settings);
    const css = cssSnippet(render);
    expect(css).toContain(".page-border {");
    expect(css).toContain('<div class="page-border" aria-hidden="true"></div>');
    expect(css).toContain(`background-size: ${render.backgroundSize};`);
    expect(css).toContain("background-repeat: repeat-x;");
    expect(css).toContain(`background-image: ${render.backgroundImage};`);
    expect(css).toContain(`height: ${render.height};`);
  });

  it("text color CSS cuts the same drawing, at the same size, out of the text color", () => {
    const render = renderBorder(entry.asset, settings);
    const css = textColorBorderCss(render);
    expect(css).toContain("background-color: currentColor;");
    expect(css).toContain(
      `mask: ${render.backgroundImage} repeat-x left top / ${render.backgroundSize};`,
    );
    expect(css).toContain(`height: ${render.height};`);
  });

  it("icon JavaScript snippet uses the entry's import, current size and color", () => {
    const code = iconJavascriptSnippet(functional, { size: 32, color: "#123abc" });
    expect(code).toContain(`import { renderIcon } from "kbach-khmer";`);
    expect(code).toContain(`import { romduol } from "kbach-khmer/studies/romduol";`);
    expect(code).toContain(`renderIcon(romduol, { size: 32, color: "#123abc" })`);
    expect(code).toContain(`setAttribute("aria-label", "Open")`);
    expect(iconJavascriptSnippet(decorative, { size: 24, color: "#000000" })).toContain(
      `aria-hidden="true"`,
    );
  });

  it("icon React and Vue snippets draw the same icon as the JavaScript", () => {
    for (const snippet of [iconReactSnippet, iconVueSnippet]) {
      const code = snippet(functional, { size: 32, color: "#123abc" });
      expect(code).toContain(`import { romduol } from "${functional.importPath}";`);
      expect(code).toContain(`renderIcon(romduol, { size: 32, color: "#123abc" })`);
    }
  });

  it("icon accessibility snippet embeds the exported SVG, hidden, in a link and a named button", () => {
    const { svg } = renderIcon(functional.asset, { size: 24 });
    const html = iconAccessibilitySnippet(functional, svg);
    expect(html.split(svg)).toHaveLength(3);
    expect(svg).toContain(`aria-hidden="true"`);
    expect(html).toContain(`<button type="button" aria-label="Open">`);
    const { svg: other } = renderIcon(decorative.asset);
    const plain = iconAccessibilitySnippet(decorative, other);
    expect(plain).toContain("This icon is decorative");
    expect(plain).not.toContain("<button");
  });

  it("text color SVG leaves no color of its own, for every icon", () => {
    const icons = STUDIES.flatMap(({ asset }) => (asset.kind === "icon" ? [asset] : []));
    expect(icons.length).toBeGreaterThan(50);
    for (const icon of icons) {
      const svg = textColorSvg(renderIcon(icon, { size: 24, color: "#ABCDEF" }));
      expect(svg).toContain('fill="currentColor"');
      expect(svg).not.toMatch(/#[0-9a-f]{3,8}"/i);
    }
  });

  it("text color SVG leaves no color of its own, for every loader, moving or with progress", () => {
    for (const { asset } of LOADERS) {
      const progress = asset.parts.some(({ step }) => step) ? [{}, { value: 40 }] : [{}];
      for (const extra of progress) {
        const svg = textColorSvg(renderLoader(asset, { color: "#ABCDEF", ...extra }));
        expect(svg).toContain('fill="currentColor"');
        expect(svg).not.toMatch(/#[0-9a-f]{3,8}"/i);
      }
    }
  });

  it("server snippets load the piece, then draw it with the current settings", () => {
    const url = "https://api.example/api/public/assets/some-piece";
    for (const snippet of [
      serverRepeatSnippet,
      serverRepeatVueSnippet,
      serverRepeatReactSnippet,
      saveRepeatSnippet,
    ]) {
      const code = snippet("border", url, settings);
      expect(code).toContain(`import { renderBorder } from "kbach-khmer";`);
      expect(code).toContain(`await fetch("${url}")`);
      expect(code).toContain(`color: "#123abc"`);
      expect(code).toContain("motifSize: 40.5");
    }
    // Next.js stops at a component with state unless its file starts like this.
    expect(serverRepeatReactSnippet("border", url, settings)).toMatch(/^"use client";/);
    // TypeScript cannot work out the type of a state that starts as null.
    expect(serverRepeatReactSnippet("border", url, settings)).toContain("useState({})");
    const icon = serverIconSnippet(url, functional, { size: 32, color: "#123abc" });
    expect(icon).toContain(`await fetch("${url}")`);
    expect(icon).toContain(`renderIcon(asset, { size: 32, color: "#123abc" })`);
  });
});
