import { describe, expect, it } from "vitest";
import { KbachKhmerError, renderDrawing, renderIcon, validateDrawing } from "../src/index.js";
import { devDoorway } from "../src/fixtures/dev-doorway.js";

const drawing = {
  width: 40,
  height: 10,
  shapes: [
    { type: "rect", x: 4, y: 2, width: 8, height: 6 },
    { type: "circle", cx: 30, cy: 5, r: 3 },
  ],
} as const;

describe("validateDrawing", () => {
  it("accepts plain geometry and returns it unchanged", () => {
    expect(validateDrawing(drawing)).toBe(drawing);
  });

  it("applies the asset shape rules with drawing paths", () => {
    expect(() =>
      validateDrawing({
        ...drawing,
        shapes: [{ type: "rect", x: 35, y: 0, width: 10, height: 2 }],
      }),
    ).toThrow(/drawing\.shapes\[0\]: extends beyond the drawing area width/);
    expect(() => validateDrawing({ ...drawing, shapes: [] })).toThrow(
      /drawing\.shapes: must be a non-empty array/,
    );
    expect(() => validateDrawing({ ...drawing, width: 0 })).toThrow(KbachKhmerError);
    expect(() => validateDrawing({ ...drawing, extra: 1 })).toThrow(/drawing\.extra/);
  });
});

describe("renderDrawing", () => {
  it("scales the drawing area to the requested width, keeping proportions", () => {
    const out = renderDrawing(drawing, { color: "#224466", width: 80 });
    expect(out.width).toBe(80);
    expect(out.height).toBe(20);
    expect(out.svg).toContain('width="80" height="20" viewBox="0 0 40 10" aria-hidden="true"');
    expect(out.svg).toContain('fill="#224466"');
    expect(out.dataUrl.startsWith('url("data:image/svg+xml,')).toBe(true);
  });

  it("draws the same path as the icon renderer for the same shapes", () => {
    const icon = renderIcon(devDoorway, { size: 24, color: "#112233" });
    const plain = renderDrawing(
      { width: devDoorway.grid, height: devDoorway.grid, shapes: devDoorway.shapes },
      { color: "#112233", width: 24 },
    );
    const path = (svg: string) => /<path [^>]*\/>/.exec(svg)?.[0];
    expect(path(plain.svg)).toBe(path(icon.svg));
  });

  it("requires a color and checks the width", () => {
    expect(() => renderDrawing(drawing, {} as never)).toThrow(/options\.color: is required/);
    expect(() => renderDrawing(drawing, { color: "#000000", width: 0 })).toThrow(/options\.width/);
    expect(() => renderDrawing(drawing, { color: "#000000", size: 2 } as never)).toThrow(
      /UNKNOWN|not a supported option/,
    );
  });
});
