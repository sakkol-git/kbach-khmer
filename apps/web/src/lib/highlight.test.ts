import { describe, expect, it } from "vitest";
import { BORDERS } from "./catalog";
import { highlight } from "./highlight";
import { javascriptSnippet, reactSnippet, vueSnippet } from "./snippets";

const kinds = (code: string) =>
  highlight(code)
    .filter((token) => token.kind)
    .map((token) => [token.kind, token.text]);

describe("highlight", () => {
  it("never changes the code", () => {
    const [first] = BORDERS;
    if (!first) throw new Error("Missing border");
    const settings = { color: "#8b5e34", motifSize: 32 };
    const samples = [
      "",
      "plain",
      javascriptSnippet(first, settings),
      vueSnippet(first, settings),
      reactSnippet(first, settings),
      `<svg width="4"><path d="M0 0"/></svg>`,
      `an "unclosed string\nand 'another`,
    ];
    for (const code of samples) {
      expect(
        highlight(code)
          .map((token) => token.text)
          .join(""),
      ).toBe(code);
    }
  });

  it("colors JavaScript", () => {
    expect(kinds(`const size = 48; // it's "one" tile`)).toEqual([
      ["keyword", "const"],
      ["number", "48"],
      ["comment", `// it's "one" tile`],
    ]);
  });

  it("keeps comment marks inside strings, and keywords inside names", () => {
    expect(kinds(`load("https://a.test")`)).toEqual([["string", `"https://a.test"`]]);
    expect(kinds("value.from + importPath + dev-new")).toEqual([]);
  });

  it("colors shell comments only at the start of a line", () => {
    expect(kinds("# In your project\nnpm install # x")).toEqual([["comment", "# In your project"]]);
  });

  it("leaves very long code plain", () => {
    expect(highlight("const a = 1;\n".repeat(2000))).toHaveLength(1);
  });
});
