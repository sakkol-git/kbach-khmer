import { describe, expect, it } from "vitest";
import { devCurvedBorder } from "kbach-khmer/fixtures/dev-curved-border";
import { CATALOG } from "./catalog";
import { MAX_MARKERS, describeParts, drawingParts, lineDrawing } from "./drawing-view";

describe("drawingParts", () => {
  it("reads corners, circle centers, curve ends and handles from the geometry", () => {
    const parts = drawingParts([
      { type: "rect", x: 1, y: 2, width: 3, height: 4 },
      { type: "circle", cx: 5, cy: 6, r: 2 },
      {
        type: "outline",
        contours: [
          {
            start: [0, 0],
            segments: [
              ["C", 0, 0, 4, 2, 4, 4],
              ["L", 0, 4],
              ["C", 1, 3, 1, 1, 0, 0],
            ],
            hole: false,
          },
        ],
      },
    ]);
    expect(parts.outline).toBe(
      "M1 2L4 2L4 6L1 6ZM3 6A2 2 0 1 1 7 6A2 2 0 1 1 3 6ZM0 0C0 0 4 2 4 4L0 4C1 3 1 1 0 0Z",
    );
    // The last curve ends on the start point, which is counted once.
    expect(parts.points).toBe("M1 2h0M4 2h0M4 6h0M1 6h0M5 6h0M0 0h0M4 4h0M0 4h0");
    // The first control point lies on the start, so it has no handle.
    expect(parts.handles).toBe("M4 4L4 2M0 4L1 3M0 0L1 1");
    expect(describeParts(parts)).toBe("3 shapes, 8 points, 3 curve handles");
  });

  it("covers every catalog sample", () => {
    for (const { asset } of CATALOG) {
      const parts = drawingParts(asset.shapes);
      expect(parts.counts.shapes).toBe(asset.shapes.length);
      expect(parts.points.split("M")).toHaveLength(parts.counts.points + 1);
      expect(parts.outline).not.toMatch(/NaN|undefined/);
    }
    expect(describeParts(drawingParts(devCurvedBorder.shapes))).toBe(
      "4 shapes, 11 points, 12 curve handles",
    );
  });
});

describe("lineDrawing", () => {
  const svgOf = (url: string) =>
    decodeURIComponent(url.replace(/^url\("data:image\/svg\+xml,/, "").replace(/"\)$/, ""));
  const square = { type: "rect", x: 0, y: 0, width: 2, height: 2 } as const;

  it("joins a repeating unit to its neighbors, and leaves an icon alone", () => {
    const drawing = { width: 10, height: 10, shapes: [square] };
    const tile = svgOf(lineDrawing(drawing, { repeats: true, height: 100 }));
    expect(tile).toContain('<use href="#a" x="-10"/><use href="#a" x="10"/>');
    expect(tile).toContain('viewBox="0 -0.8 10 11.6"');
    expect(svgOf(lineDrawing(drawing, { repeats: false, height: 100 }))).not.toContain("<use");
  });

  it("keeps lines the same width on screen at every size", () => {
    const drawing = { width: 10, height: 10, shapes: [square] };
    expect(svgOf(lineDrawing(drawing, { repeats: false, height: 100 }))).toContain('width="0.15"');
    expect(svgOf(lineDrawing(drawing, { repeats: false, height: 50 }))).toContain('width="0.3"');
  });

  it("leaves out the points of a very detailed drawing", () => {
    const many = Array.from({ length: MAX_MARKERS / 4 + 1 }, () => square);
    const svg = svgOf(
      lineDrawing({ width: 10, height: 10, shapes: many }, { repeats: false, height: 100 }),
    );
    expect(svg).not.toContain('stroke-linecap="square"');
  });
});
