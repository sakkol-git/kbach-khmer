import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import docsNav from "../../messages/en/docsNav.json";
import { loaderSamples } from "./loaders";
import { ExampleError, importsFor, parseCall, runCall } from "./live-example";
import { patternSamples } from "./patterns";
import { liveSamples } from "./study-entries";

const samples = [
  ...liveSamples("kbach-angkor-border", "romduol"),
  ...patternSamples("jasmine-net-pattern"),
  ...loaderSamples("naga-loader"),
];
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
      parseCall(`renderBorder(kbachAngkorBorder, {\n  color: '#a3312a',\n  motifSize: 40.5,\n});`),
    ).toEqual({
      name: "renderBorder",
      asset: "kbachAngkorBorder",
      options: { color: "#a3312a", motifSize: 40.5 },
    });
    expect(parseCall("renderIcon(romduol)").options).toEqual({});
  });

  it("skips comments and reads backticks", () => {
    const { options } = parseCall(
      "// Mine\nrenderBorder(kbachAngkorBorder, { /* was: 1 */\n  color: `#a3312a`,\n  // motifSize: 72,\n}) // end",
    );
    expect(options).toEqual({ color: "#a3312a" });
  });

  it.each([
    ["renderBorder(kbachAngkorBorder, { color: #a3312a })", "in quotes, not “#a3312a”"],
    ["renderBorder(kbachAngkorBorder, { motifSize: 96 / 2 })", "Unexpected “/”"],
    ["renderBorder(kbachAngkorBorder, { color: `${ink}` })", "Unexpected “${”"],
    ["renderBorder(kbachAngkorBorder", "Add a “)”"],
    ["renderBorder(kbachAngkorBorder, { color: red })", "needs a number or a text in quotes"],
    [`renderBorder(kbachAngkorBorder, { color: "#fff })`, "closing quote"],
    ["renderBorder(kbachAngkorBorder); alert(1)", "one call only"],
    ["fetch(kbachAngkorBorder)", "not one of the functions"],
    ["constructor(kbachAngkorBorder)", "not one of the functions"],
    ["renderBorder(window)", "no ornament called"],
    ["renderBorder(romduol)", "is an icon"],
    ["renderIcon(kbachAngkorBorder)", "is a border"],
    ["renderLoader(kbachAngkorBorder)", "is a border"],
    ["renderLoader(romduol)", "is an icon"],
    ["renderIcon(nagaLoader)", "is a loader"],
    ["renderBorder(jasmineNetPattern)", "is a pattern"],
    ["renderPattern(kbachAngkorBorder)", "is a border"],
    ["exportPatternSvg(romduol)", "is an icon"],
    ["", "Expected a function name"],
  ])("explains what is wrong with %s", (source, message) => {
    expect(problemOf(source)).toContain(message);
  });

  it("lets the library check the options", () => {
    expect(() => run(`renderBorder(kbachAngkorBorder, { color: "red" })`)).toThrow(/#RRGGBB/i);
    expect(() => run(`exportBorderSvg(kbachAngkorBorder)`)).toThrow(/width|options/i);
    expect(() => run(`exportPatternSvg(jasmineNetPattern, { width: 200 })`)).toThrow(/height/);
  });

  it("returns what the page draws", () => {
    expect(run("renderBorder(kbachAngkorBorder, { motifSize: 96 })")).toMatchObject({
      kind: "border",
      render: { height: "120px" },
    });
    expect(run("exportBorderSvg(kbachAngkorBorder, { width: 480 })")).toMatchObject({
      kind: "file",
      width: 480,
    });
    const pattern = run("renderPattern(jasmineNetPattern, { motifSize: 96 })");
    expect(pattern).toMatchObject({ kind: "pattern", render: { backgroundRepeat: "repeat" } });
    expect(run("exportPatternSvg(jasmineNetPattern, { width: 480, height: 240 })")).toMatchObject({
      kind: "file",
      width: 480,
      height: 240,
    });
    expect(run("renderIcon(romduol, { size: 32 })")).toMatchObject({ kind: "icon", size: 32 });
    expect(run("renderLoader(nagaLoader, { size: 320, value: 40 })")).toMatchObject({
      kind: "loader",
      width: 320,
      height: 62,
    });
  });

  it("writes the imports a call needs", () => {
    expect(importsFor(parseCall("renderIcon(romduol)"), samples)).toBe(
      `import { renderIcon } from "kbach-khmer";\nimport { romduol } from "kbach-khmer/studies/romduol";`,
    );
  });
});
