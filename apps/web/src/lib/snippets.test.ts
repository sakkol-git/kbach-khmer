import { describe, expect, it } from "vitest";
import { renderBorder } from "kbach-khmer";
import { findEntry } from "./catalog";
import { cssSnippet, javascriptSnippet, reactSnippet, vueSnippet } from "./snippets";

const entry = findEntry("dev-stepped-border");
if (!entry) throw new Error("fixture missing from catalog");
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
});
