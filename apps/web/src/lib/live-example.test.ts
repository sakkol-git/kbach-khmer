import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import docsNav from "../../messages/en/docsNav.json";
import { CATALOG, hasPackageExport } from "./catalog";
import { ExampleError, importsFor, parseCall, runCall } from "./live-example";

const samples = CATALOG.filter(hasPackageExport);
const run = (source: string) => runCall(parseCall(source), samples);

/** What an English reader sees when a call is refused. */
function problemOf(source: string): string {
  const t = createTranslator({ locale: "en", messages: docsNav });
  try {
    run(source);
  } catch (error) {
    if (error instanceof ExampleError) return t(`live.error.${error.key}`, error.values);
    throw error;
  }
  return "";
}

describe("live docs examples", () => {
  it("reads a call with options, either quote and a trailing comma", () => {
    expect(
      parseCall(`renderBorder(devCurvedBorder, {\n  color: '#a3312a',\n  motifSize: 40.5,\n});`),
    ).toEqual({
      name: "renderBorder",
      asset: "devCurvedBorder",
      options: { color: "#a3312a", motifSize: 40.5 },
    });
    expect(parseCall("renderIcon(devBook)").options).toEqual({});
  });

  it.each([
    ["renderBorder(devCurvedBorder", "Add a “)”"],
    ["renderBorder(devCurvedBorder, { color: red })", "needs a number or a text in quotes"],
    [`renderBorder(devCurvedBorder, { color: "#fff })`, "closing quote"],
    ["renderBorder(devCurvedBorder); alert(1)", "one call only"],
    ["fetch(devCurvedBorder)", "not one of the functions"],
    ["constructor(devCurvedBorder)", "not one of the functions"],
    ["renderBorder(window)", "no ornament called"],
    ["renderBorder(devBook)", "is an icon"],
    ["renderIcon(devCurvedBorder)", "is a border"],
    ["", "Expected a function name"],
  ])("explains what is wrong with %s", (source, message) => {
    expect(problemOf(source)).toContain(message);
  });

  it("lets the library check the options", () => {
    expect(() => run(`renderBorder(devCurvedBorder, { color: "red" })`)).toThrow(/#RRGGBB/i);
    expect(() => run(`exportBorderSvg(devCurvedBorder)`)).toThrow(/width|options/i);
  });

  it("returns what the page draws", () => {
    expect(run("renderBorder(devCurvedBorder, { motifSize: 96 })")).toMatchObject({
      kind: "border",
      style: { height: "32px" },
    });
    expect(run("exportBorderSvg(devCurvedBorder, { width: 480 })")).toMatchObject({
      kind: "file",
      width: 480,
    });
    expect(run("renderIcon(devBook, { size: 32 })")).toMatchObject({ kind: "icon", size: 32 });
  });

  it("writes the imports a call needs", () => {
    expect(importsFor(parseCall("renderIcon(devBook)"), samples)).toBe(
      `import { renderIcon } from "kbach-khmer";\nimport { devBook } from "kbach-khmer/fixtures/dev-book";`,
    );
  });
});
