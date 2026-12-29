import { describe, expect, it } from "vitest";
import {
  KbachKhmerError,
  TECHNICAL_LIMITS,
  exportBorderSvg,
  renderBorder,
  renderDrawing,
  shapeBounds,
  validateDrawing,
  type BorderShape,
  type HorizontalBorderAsset,
  type OutlineContour,
} from "../src/index.js";
import { devCurvedBorder } from "../src/fixtures/dev-curved-border.js";

const oval: OutlineContour = {
  start: [12, 6],
  segments: [
    ["C", 16, 0, 32, 0, 36, 6],
    ["C", 32, 12, 16, 12, 12, 6],
  ],
  hole: false,
};
const opening: OutlineContour = {
  start: [17, 6],
  segments: [
    ["C", 20, 3, 28, 3, 31, 6],
    ["C", 28, 9, 20, 9, 17, 6],
  ],
  hole: true,
};
/** `opening`, drawn the other way round by hand. */
const openingReversed: OutlineContour = {
  start: [17, 6],
  segments: [
    ["C", 20, 9, 28, 9, 31, 6],
    ["C", 28, 3, 20, 3, 17, 6],
  ],
  hole: true,
};

const draw = (...shapes: BorderShape[]) => ({ width: 48, height: 16, shapes });
const outline = (...contours: OutlineContour[]): BorderShape => ({ type: "outline", contours });
const pathData = (shapes: BorderShape[]) =>
  / d="([^"]+)"/.exec(renderDrawing(draw(...shapes), { color: "#000000" }).svg)![1]!;

/**
 * Independent check of what a browser fills: reads the emitted path data,
 * walks each curve in 200 steps and applies SVG's nonzero rule at one point.
 */
function filled(d: string, px: number, py: number): boolean {
  let winding = 0;
  let from: [number, number] = [0, 0];
  let start = from;
  const line = (to: [number, number]) => {
    const [x1, y1] = from;
    const [x2, y2] = to;
    if (y1 > py !== y2 > py && px < x1 + ((py - y1) * (x2 - x1)) / (y2 - y1)) {
      winding += y2 > y1 ? 1 : -1;
    }
    from = to;
  };
  for (const [, command, args] of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
    const v = args!.trim().split(/\s+/).map(Number);
    if (command === "M") start = from = [v[0]!, v[1]!];
    else if (command === "L") line([v[0]!, v[1]!]);
    else if (command === "Z") line(start);
    else {
      const [x0, y0] = from;
      for (let i = 1; i <= 200; i += 1) {
        const t = i / 200;
        const u = 1 - t;
        const at = (a: number, b: number, c: number, e: number) =>
          u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
        line([at(x0, v[0]!, v[2]!, v[4]!), at(y0, v[1]!, v[3]!, v[5]!)]);
      }
    }
  }
  return winding !== 0;
}

function errorOf(value: unknown): KbachKhmerError {
  try {
    validateDrawing(value);
  } catch (error) {
    expect(error).toBeInstanceOf(KbachKhmerError);
    return error as KbachKhmerError;
  }
  throw new Error("expected the drawing to be refused");
}

describe("outline rendering", () => {
  it("writes curves exactly instead of flattening them", () => {
    expect(pathData([outline(oval)])).toBe("M12 6C16 0 32 0 36 6C32 12 16 12 12 6Z");
  });

  it("cuts a hole, whichever way it was drawn", () => {
    for (const hole of [opening, openingReversed]) {
      const d = pathData([outline(oval, hole)]);
      expect(filled(d, 14, 6)).toBe(true);
      expect(filled(d, 24, 6)).toBe(false);
      expect(filled(d, 2, 6)).toBe(false);
    }
  });

  it("fills an island inside a hole, and a shape painted over a hole", () => {
    const island: OutlineContour = {
      start: [23, 5],
      segments: [
        ["L", 23, 7],
        ["L", 25, 7],
        ["L", 25, 5],
      ],
      hole: false,
    };
    expect(filled(pathData([outline(oval, opening, island)]), 24, 6)).toBe(true);
    const over: BorderShape = { type: "circle", cx: 24, cy: 6, r: 1 };
    const d = pathData([outline(oval, opening)]);
    expect(filled(d, 24, 6)).toBe(false);
    // The circle winds clockwise like the oval, so it is not cancelled by the hole.
    const rect: BorderShape = { type: "rect", x: 23, y: 5, width: 2, height: 2 };
    expect(filled(pathData([outline(oval, opening), rect]), 24, 6)).toBe(true);
    expect(pathData([outline(oval, opening), over])).toContain("A1 1 0 1 1");
  });

  it("joins neighbouring tiles at the same height and slope", () => {
    const { svg, tileCount } = exportBorderSvg(devCurvedBorder, { width: 473, motifSize: 47.3 });
    expect(tileCount).toBe(10);
    const d = / d="([^"]+)"/.exec(svg)![1]!;
    // Just under the wave on both sides of every seam.
    for (let i = 1; i < 10; i += 1) {
      const y = 14 * (47.3 / 48);
      expect(filled(d, i * 47.3 - 0.01, y)).toBe(true);
      expect(filled(d, i * 47.3 + 0.01, y)).toBe(true);
    }
  });

  it("is deterministic and keeps the documented output shape", () => {
    const a = renderBorder(devCurvedBorder);
    expect(a).toEqual(renderBorder(structuredClone(devCurvedBorder)));
    expect(a.tileSvg).toMatch(
      /^<svg xmlns="[^"]+" width="48" height="16" viewBox="0 0 48 16"><path fill="#326453" d="[MLCAZ0-9 .-]+"\/><\/svg>$/,
    );
  });
});

describe("shapeBounds", () => {
  it("measures the curve itself, not its control points", () => {
    // Midpoint of a cubic with controls at y = 0: 6·¼ + 0·¾ = 1.5.
    expect(shapeBounds(outline(oval))).toEqual([12, 1.5, 36, 10.5]);
  });

  it("agrees with dense sampling for uneven curves", () => {
    const contour: OutlineContour = {
      start: [5, 5],
      segments: [
        ["C", 40, -6, -9, 21, 30, 9],
        ["L", 6, 12],
      ],
      hole: false,
    };
    const xs: number[] = [6];
    const ys: number[] = [12];
    for (let i = 0; i <= 20000; i += 1) {
      const t = i / 20000;
      const u = 1 - t;
      const at = (a: number, b: number, c: number, e: number) =>
        u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
      xs.push(at(5, 40, -9, 30));
      ys.push(at(5, -6, 21, 9));
    }
    const expected = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    shapeBounds(outline(contour)).forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 5));
  });
});

describe("outline validation", () => {
  it("accepts control points outside the drawing area when the curve stays inside", () => {
    // Peaks at y = 0.25 although both controls are at y = -2.
    const arch: OutlineContour = {
      start: [4, 7],
      segments: [["C", 4, -2, 20, -2, 20, 7]],
      hole: false,
    };
    expect(shapeBounds(outline(arch))[1]).toBeCloseTo(0.25, 12);
    expect(() => validateDrawing(draw(outline(arch)))).not.toThrow();
  });

  it("refuses a curve that bulges out although its points are inside", () => {
    const bulge: OutlineContour = {
      start: [2, 4],
      segments: [
        ["C", -8, 6, -8, 10, 2, 12],
        ["L", 20, 8],
      ],
      hole: false,
    };
    const error = errorOf(draw(outline(bulge)));
    expect(error.code).toBe("INVALID_ASSET");
    expect(error.path).toBe("drawing.shapes[0].contours[0]");
    expect(error.message).toMatch(/including its curves/);
  });

  it("allows only rounding error past the edge", () => {
    const at = (y: number): OutlineContour => ({
      start: [4, y],
      segments: [
        ["L", 20, 8],
        ["L", 4, 8],
      ],
      hole: false,
    });
    expect(() => validateDrawing(draw(outline(at(-0.00005))))).not.toThrow();
    expect(errorOf(draw(outline(at(-0.0001)))).code).toBe("INVALID_ASSET");
  });

  it("refuses malformed outlines and names the exact place", () => {
    const base = "drawing.shapes[0]";
    const contour = (patch: Record<string, unknown>) =>
      draw({ type: "outline", contours: [{ ...oval, ...patch }] } as unknown as BorderShape);
    const cases: [unknown, string][] = [
      [draw({ type: "outline", contours: [] }), `${base}.contours`],
      [contour({ hole: undefined }), `${base}.contours[0].hole`],
      [contour({ start: [1] }), `${base}.contours[0].start`],
      [contour({ start: ["1", 2] }), `${base}.contours[0].start[0]`],
      [contour({ segments: "M0 0L1 1" }), `${base}.contours[0].segments`],
      [contour({ segments: [["L", 1, 1]] }), `${base}.contours[0].segments`],
      [contour({ segments: [] }), `${base}.contours[0].segments`],
      [contour({ segments: [["Q", 1, 1, 2, 2]] }), `${base}.contours[0].segments[0]`],
      [contour({ segments: [["constructor", 1]] }), `${base}.contours[0].segments[0]`],
      [contour({ segments: [["L", 1, 1, 1]] }), `${base}.contours[0].segments[0]`],
      [contour({ segments: [["L", NaN, 1]] }), `${base}.contours[0].segments[0][1]`],
      [
        contour({ segments: [["C", 1e308, 1, 1e308, 1, 2, 2]] }),
        `${base}.contours[0].segments[0][1]`,
      ],
      [contour({ extra: 1 }), `${base}.contours[0].extra`],
      [draw(outline(opening)), `${base}.contours`],
      [draw(outline(oval, { ...opening, start: [1, 6] })), `${base}.contours[1]`],
    ];
    for (const [value, path] of cases) expect(errorOf(value).path).toBe(path);
  });

  it("limits contours and the total number of segments", () => {
    const many = Array.from({ length: TECHNICAL_LIMITS.maxOutlineContours + 1 }, () => oval);
    expect(errorOf(draw(outline(...many))).path).toBe("drawing.shapes[0].contours");
    const zigzag = (count: number): OutlineContour => ({
      start: [0, 0],
      segments: Array.from({ length: count }, (_, i) => ["L", (i * 7) % 48, i % 16] as const),
      hole: false,
    });
    const half = TECHNICAL_LIMITS.maxOutlineSegments / 2;
    expect(() => validateDrawing(draw(outline(zigzag(half)), outline(zigzag(half))))).not.toThrow();
    expect(errorOf(draw(outline(zigzag(half)), outline(zigzag(half + 1)))).path).toBe(
      "drawing.shapes",
    );
  });
});

describe("export size limit", () => {
  const detailed: HorizontalBorderAsset = {
    ...devCurvedBorder,
    motifSize: { default: 48, min: 4, max: 192 },
    shapes: Array.from({ length: 200 }, () => outline(oval, opening)),
  };

  it("stops a detailed motif that repeats too often, and says what to change", () => {
    let error: unknown;
    try {
      exportBorderSvg(detailed, { width: 8192, motifSize: 4 });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(KbachKhmerError);
    expect((error as KbachKhmerError).code).toBe("EXPORT_TOO_LARGE");
    expect((error as KbachKhmerError).message).toMatch(
      /2048 repeats .* about \d+\.\d MB; the limit is 5\.0 MB\. Use a larger motif size/,
    );
  });

  it("still exports the same motif at a normal size, within the limit", () => {
    const file = exportBorderSvg(detailed, { width: 1280 });
    expect(file.svg.length).toBeLessThan(TECHNICAL_LIMITS.maxExportBytes);
    expect(renderBorder(detailed, { motifSize: 4 }).tileWidth).toBe(4);
  });

  it("leaves the widest export of every simple fixture alone", () => {
    expect(exportBorderSvg(devCurvedBorder, { width: 8192, motifSize: 12 }).tileCount).toBe(683);
  });
});
