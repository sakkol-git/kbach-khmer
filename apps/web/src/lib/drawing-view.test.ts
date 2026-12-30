import type { BorderShape } from "kbach-khmer";
import { describe, expect, it } from "vitest";
import { devCurvedBorder } from "../../../../packages/kbach-khmer/test/fixtures/dev-curved-border";
import { MAX_MARKERS, drawingParts, lineDrawing } from "./drawing-view";
import { homeCollection } from "./study-entries";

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
    expect(parts.points).toBe(
      "M1 2h.001M4 2h.001M4 6h.001M1 6h.001M5 6h.001M0 0h.001M4 4h.001M0 4h.001",
    );
    // The first control point lies on the start, so it has no handle.
    expect(parts.handles).toBe("M4 4L4 2M0 4L1 3M0 0L1 1");
    expect(parts.counts).toEqual({ shapes: 3, points: 8, handles: 3 });
  });

  it("covers every kind of piece", () => {
    for (const { asset } of homeCollection()) {
      const parts = drawingParts(asset.shapes);
      expect(parts.counts.shapes).toBe(asset.shapes.length);
      expect(parts.points.split("M")).toHaveLength(parts.counts.points + 1);
      expect(parts.outline).not.toMatch(/NaN|undefined/);
    }
    expect(drawingParts(devCurvedBorder.shapes).counts).toEqual({
      shapes: 4,
      points: 11,
      handles: 12,
    });
  });
});

describe("lineDrawing", () => {
  const svgOf = (url: string) =>
    decodeURIComponent(url.replace(/^url\("data:image\/svg\+xml,/, "").replace(/"\)$/, ""));
  const square = { type: "rect", x: 0, y: 0, width: 2, height: 2 } as const;

  it("joins a repeating unit to its neighbors, and leaves an icon alone", () => {
    const drawing = { width: 10, height: 10, shapes: [square] };
    const tile = svgOf(lineDrawing(drawing, { repeat: "row", height: 100 }));
    expect(tile).toContain('<use href="#a" x="-10"/><use href="#a" x="10"/>');
    expect(tile).toContain('viewBox="0 -0.8 10 11.6"');
    expect(svgOf(lineDrawing(drawing, { repeat: "once", height: 100 }))).not.toContain("<use");
  });

  it("joins a pattern's unit to its eight neighbors, and marks all four edges", () => {
    const drawing = { width: 10, height: 20, shapes: [square] };
    const tile = svgOf(lineDrawing(drawing, { repeat: "area", height: 100 }));
    expect(tile.match(/<use /g)).toHaveLength(8);
    expect(tile).toContain('<use href="#a" x="10" y="20"/>');
    expect(tile).toContain('viewBox="0 0 10 20"');
    expect(tile).toContain("M0 0H10M0 20H10");
  });

  it("keeps lines the same width on screen at every size", () => {
    const drawing = { width: 10, height: 10, shapes: [square] };
    expect(svgOf(lineDrawing(drawing, { repeat: "once", height: 100 }))).toContain('width="0.15"');
    expect(svgOf(lineDrawing(drawing, { repeat: "once", height: 50 }))).toContain('width="0.3"');
  });

  it("keeps only small points when curve handles have no room", () => {
    const leaf: BorderShape = {
      type: "outline",
      contours: [
        {
          start: [1, 5],
          hole: false,
          segments: [
            ["C", 3, 1, 7, 1, 9, 5],
            ["C", 7, 9, 3, 9, 1, 5],
          ],
        },
      ],
    };
    const lines = (height: number) =>
      svgOf(lineDrawing({ width: 10, height: 10, shapes: [leaf] }, { repeat: "once", height }));
    expect(lines(100)).toContain('stroke-linecap="round"');
    expect(lines(20)).not.toContain('stroke-linecap="round"');
    expect(lines(20)).toContain('stroke-linecap="square"');
    expect(lines(10)).not.toContain("stroke-linecap");
  });

  it("leaves out the points of a very detailed drawing", () => {
    const many = Array.from({ length: MAX_MARKERS / 4 + 1 }, () => square);
    const svg = svgOf(
      lineDrawing({ width: 10, height: 10, shapes: many }, { repeat: "once", height: 100 }),
    );
    expect(svg).not.toContain('stroke-linecap="square"');
  });
});
