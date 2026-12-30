import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderLoader } from "kbach-khmer";
import {
  draftLoader,
  importSvg,
  startingMovement,
  withMovement,
  type ImportResult,
} from "../src/index.js";

const sample = readFileSync(join(import.meta.dirname, "../samples/loader-steps.svg"), "utf8");
const loader = (source: string) => importSvg(source, { kind: "loader" });
const svg = (body: string, attrs = "") => `<svg viewBox="0 0 40 20"${attrs}>${body}</svg>`;
const file = (body: string, attrs = "") =>
  svg(body, attrs).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
const group = (id: string, attrs = "", x = 0) =>
  `<g id="${id}"${attrs}><rect x="${x}" width="4" height="4"/></g>`;
const FADE = ` data-motion='[{"type":"fade","from":0.2,"phase":0,"times":1}]'`;

function ok(result: ImportResult) {
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 2));
  return { ...result.artwork, movement: result.artwork.movement! };
}
function codes(result: ImportResult) {
  if (result.ok) throw new Error("expected the import to fail");
  return result.issues.map(({ code }) => code);
}

describe("loaders", () => {
  it("reads the drawing, its parts and how they move from one file", () => {
    const artwork = ok(loader(sample));
    expect(artwork.drawing).toMatchObject({ width: 96, height: 32 });
    expect(artwork.drawing.shapes).toHaveLength(3);
    expect(artwork.movement.duration).toEqual({ default: 1800, min: 900, max: 5400 });
    expect(artwork.movement.parts[1]).toEqual({
      name: "dot-2",
      shapes: 1,
      step: true,
      motions: [{ type: "trail", from: 0.2, phase: 0.6667, times: 1 }],
    });
    const draft = draftLoader(artwork, artwork.color);
    expect(renderLoader(draft).svg).toContain("@keyframes kbach-trail");
    expect(renderLoader(draft, { value: 50 }).value).toBe(50);
  });

  it("keeps the shapes of each part together, in the order of the file", () => {
    const body = `<g id="a"><rect width="1" height="1"/><rect x="2" width="1" height="1"/></g>${group("b", FADE, 9)}`;
    const artwork = ok(loader(file(body)));
    expect(artwork.movement.parts.map(({ shapes }) => shapes)).toEqual([2, 1]);
    const draft = draftLoader(artwork, "#000000");
    expect(draft.parts[1]!.shapes).toEqual([{ type: "rect", x: 9, y: 0, width: 4, height: 4 }]);
  });

  it("looks through one layer that wraps the whole drawing", () => {
    const wrapped = file(
      `<g id="layer" transform="translate(5 0)">${group("a", FADE)}${group("b")}</g>`,
    );
    const artwork = ok(loader(wrapped));
    expect(artwork.movement.parts.map(({ name }) => name)).toEqual(["a", "b"]);
    expect(artwork.drawing.shapes[0]).toMatchObject({ x: 5 });
    // A layer that moves is itself the part.
    const moving = ok(loader(file(`<g id="layer"${FADE}>${group("a")}${group("b")}</g>`)));
    expect(moving.movement.parts.map(({ name }) => name)).toEqual(["layer"]);
  });

  it("leaves icons and borders as they were", () => {
    const { artwork } = importSvg(sample, { kind: "horizontal-border" }) as { artwork: object };
    expect(artwork).not.toHaveProperty("movement");
  });

  it.each([
    [
      "a shape outside the groups",
      `<rect width="1" height="1"/>${group("a", FADE)}`,
      "UNGROUPED_SHAPE",
    ],
    ["a group without a name", `<g${FADE}><rect width="1" height="1"/></g>`, "UNNAMED_PART"],
    ["two groups with one name", group("a", FADE) + group("a"), "UNNAMED_PART"],
    ["no movement at all", group("a") + group("b"), "MISSING_MOVEMENT"],
    ["movement that is not JSON", group("a", ` data-motion="turn"`), "INVALID_MOVEMENT"],
    ["movement that is not a list", group("a", ` data-motion="{}"`), "INVALID_MOVEMENT"],
    ["an unknown movement", group("a", ` data-motion='[{"type":"jump"}]'`), "INVALID_MOVEMENT"],
    ["one progress step", group("a", `${FADE} data-step="true"`), "INVALID_MOVEMENT"],
    ["a step that is not true or false", group("a", `${FADE} data-step="1"`), "INVALID_MOVEMENT"],
    ["movement on an empty group", `<g id="b"${FADE}></g>${group("a", FADE)}`, "INVALID_MOVEMENT"],
    ["movement inside a part", `<g id="a"${FADE}>${group("b", FADE)}</g>`, "INVALID_MOVEMENT"],
  ])("refuses %s", (_, body, code) => {
    expect(codes(loader(file(body)))).toEqual([code]);
  });

  it("refuses a cycle that is too short, too long or not a number", () => {
    for (const duration of ["100", "90000", "2s", "", "1e3"]) {
      const source = file(group("a", FADE), ` data-duration="${duration}"`);
      expect(codes(loader(source))).toEqual(["INVALID_MOVEMENT"]);
    }
  });

  it("refuses flashing, and names the part", () => {
    const fast = FADE.replace('"times":1', '"times":4');
    const result = loader(file(group("a", FADE) + group("b", fast), ` data-duration="1000"`));
    expect(result.ok ? [] : result.issues[0]).toMatchObject({
      code: "INVALID_MOVEMENT",
      element: '<g id="b">',
      message: expect.stringContaining("three times a second"),
    });
  });
});

describe("withMovement", () => {
  const settings = {
    duration: 2400,
    parts: [
      { name: "a", step: false, motions: [{ type: "turn", center: [2, 2], turns: 1 } as const] },
    ],
  };

  it("writes the movement and changes nothing else", () => {
    const before = `<?xml version="1.0"?>\r\n<!-- ក > < -->\r\n${file(group("a") + group("b"))}`;
    const after = withMovement(before, settings);
    const { movement } = ok(loader(after));
    expect(movement.duration.default).toBe(2400);
    expect(movement.parts.map(({ motions }) => motions)).toEqual([settings.parts[0]!.motions, []]);
    expect(after.replace(/ data-(motion|duration|step)=("[^"]*"|'[^']*')/g, "")).toBe(before);
  });

  it("replaces the movement a file already has, however often it runs", () => {
    const once = withMovement(sample, { duration: 900, parts: [] });
    expect(once).not.toContain("data-motion");
    expect(once).not.toContain("data-step");
    expect(once.match(/data-duration/g)).toHaveLength(1);
    const { movement } = ok(loader(sample));
    const again = { duration: movement.duration.default, parts: movement.parts };
    const written = withMovement(once, again);
    expect(ok(loader(written)).movement).toEqual(movement);
    expect(withMovement(written, again)).toBe(written);
  });

  it("is not misled by an attribute value that looks like a tag or a movement", () => {
    const tricky = file(
      `<g id="a" class="x > y"  data-note=" data-step='true' "><rect width="4" height="4"/></g>`,
    );
    const after = withMovement(tricky, settings);
    expect(after).toContain(`class="x > y"  data-note=" data-step='true' " data-motion=`);
    expect(ok(loader(after)).movement.parts[0]!.step).toBe(false);
  });

  it("refuses text that is not XML", () => {
    expect(() => withMovement("<svg><g></svg>", settings)).toThrow(TypeError);
  });
});

describe("a first movement", () => {
  const still = (inside: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 10">${inside}</svg>`;
  const group = (name: string, x: number) =>
    `<g id="${name}"><rect x="${x}" y="1" width="8" height="8"/></g>`;

  it("makes a grouped drawing a loader whose parts light up in turn", () => {
    const svg = still(group("a", 1) + group("b", 11) + group("c", 21));
    const settings = startingMovement(svg)!;
    const result = importSvg(withMovement(svg, settings), { kind: "loader" });
    expect(result.ok && result.artwork.movement?.parts).toMatchObject([
      { name: "a", step: true, motions: [{ type: "trail", phase: 0 }] },
      { name: "b", step: true, motions: [{ type: "trail", phase: 0.6667 }] },
      { name: "c", step: true, motions: [{ type: "trail", phase: 0.3333 }] },
    ]);
  });

  it("fades a single part, and leaves every other file to the importer", () => {
    const one = still(group("a", 1));
    expect(importSvg(withMovement(one, startingMovement(one)!), { kind: "loader" }).ok).toBe(true);
    expect(startingMovement(withMovement(one, startingMovement(one)!))).toBeNull();
    expect(startingMovement(still(`<rect width="8" height="8"/>`))).toBeNull();
    expect(startingMovement("<svg")).toBeNull();
  });
});
