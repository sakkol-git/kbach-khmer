import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  TECHNICAL_LIMITS,
  renderBorder,
  renderDrawing,
  shapeBounds,
  validateDrawing,
  type BorderShape,
} from "kbach-khmer";
import { CONVERTER_ID, IMPORT_LIMITS, importSvg, type ImportResult } from "../src/index.js";

const samples = join(import.meta.dirname, "..", "samples");
const sample = (name: string) => new Uint8Array(readFileSync(join(samples, name)));

function ok(result: ImportResult) {
  if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 2));
  return result;
}

function fail(result: ImportResult) {
  if (result.ok) throw new Error("expected the import to fail");
  return result;
}

const svg = (body: string, attrs = 'viewBox="0 0 24 24"') =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`;

// --- An independent oracle for visual fidelity ------------------------------
// Each source drawing is restated as point-in-shape predicates written from
// the SVG by hand. The converted shapes are rasterized at 8 samples per unit
// and must cover exactly the same sample points.

type Inside = (x: number, y: number) => boolean;

function insideShape(shape: BorderShape): Inside {
  switch (shape.type) {
    case "rect":
      return (x, y) =>
        x >= shape.x && x <= shape.x + shape.width && y >= shape.y && y <= shape.y + shape.height;
    case "circle":
      return (x, y) => (x - shape.cx) ** 2 + (y - shape.cy) ** 2 <= shape.r ** 2;
    case "polygon":
      return (x, y) => {
        let inside = false;
        const pts = shape.points;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
          const [xi, yi] = pts[i]!;
          const [xj, yj] = pts[j]!;
          if (yi > y !== yj > y && x < xi + ((y - yi) * (xj - xi)) / (yj - yi)) inside = !inside;
        }
        return inside;
      };
    case "outline": {
      // Solid or hole, by even-odd crossing of each contour in 100 steps a curve.
      const contours = shape.contours.map((contour) => {
        const points: [number, number][] = [[...contour.start]];
        for (const segment of contour.segments) {
          const [x0, y0] = points.at(-1)!;
          if (segment[0] === "L") points.push([segment[1], segment[2]]);
          else
            for (let i = 1; i <= 100; i += 1) {
              const t = i / 100;
              const u = 1 - t;
              const at = (a: number, b: number, c: number, d: number) =>
                u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d;
              points.push([
                at(x0, segment[1], segment[3], segment[5]),
                at(y0, segment[2], segment[4], segment[6]),
              ]);
            }
        }
        return { hole: contour.hole, inside: insideShape({ type: "polygon", points }) };
      });
      return (x, y) =>
        contours.reduce((n, c) => n + (c.inside(x, y) ? (c.hole ? -1 : 1) : 0), 0) > 0;
    }
  }
}

function mismatches(shapes: readonly BorderShape[], width: number, height: number, oracle: Inside) {
  const tests = shapes.map(insideShape);
  let count = 0;
  const step = 1 / 8;
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      if (tests.some((t) => t(x, y)) !== oracle(x, y)) count += 1;
    }
  }
  return count;
}

const triangle = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): Inside =>
  insideShape({
    type: "polygon",
    points: [
      [ax, ay],
      [bx, by],
      [cx, cy],
    ],
  });

describe("sample files", () => {
  it("converts the supported icon in document order, with its color and proportions", () => {
    const result = ok(importSvg(sample("icon-supported.svg"), { kind: "icon" }));
    expect(result.artwork.color).toBe("#8b5e34");
    expect(result.details.viewBox).toEqual({ minX: 0, minY: 0, width: 24, height: 24 });
    expect(result.artwork.drawing).toEqual({
      width: 24,
      height: 24,
      shapes: [
        { type: "rect", x: 4, y: 11, width: 3, height: 9 },
        { type: "rect", x: 17, y: 11, width: 3, height: 9 },
        {
          type: "polygon",
          points: [
            [12, 3],
            [21, 10],
            [3, 10],
          ],
        },
        { type: "circle", cx: 12, cy: 15, r: 2 },
        { type: "rect", x: 2, y: 20, width: 20, height: 2 },
      ],
    });
    expect(result.artwork.counts).toEqual({ rect: 3, circle: 1, polygon: 1, outline: 0 });
    expect(validateDrawing(result.artwork.drawing)).toBe(result.artwork.drawing);

    const oracle: Inside = (x, y) =>
      (x >= 4 && x <= 7 && y >= 11 && y <= 20) ||
      (x >= 17 && x <= 20 && y >= 11 && y <= 20) ||
      triangle(12, 3, 21, 10, 3, 10)(x, y) ||
      (x - 12) ** 2 + (y - 15) ** 2 <= 4 ||
      (x >= 2 && x <= 22 && y >= 20 && y <= 22);
    expect(mismatches(result.artwork.drawing.shapes, 24, 24, oracle)).toBe(0);
  });

  it("reads a pattern as one repeat unit, exactly as it reads a border", () => {
    const file = sample("pattern-lattice.svg");
    const pattern = ok(importSvg(file, { kind: "repeating-pattern" })).artwork;
    expect(pattern.kind).toBe("repeating-pattern");
    expect([pattern.drawing.width, pattern.drawing.height]).toEqual([48, 32]);
    expect(pattern.counts.polygon).toBe(5);
    expect(pattern).not.toHaveProperty("movement");
    const border = ok(importSvg(file, { kind: "horizontal-border" })).artwork;
    expect(pattern.drawing).toEqual(border.drawing);
  });

  it("refuses a kind it does not know", () => {
    const unknown = { kind: "pattern" } as unknown as Parameters<typeof importSvg>[1];
    expect(() => importSvg(sample("icon-supported.svg"), unknown)).toThrow(TypeError);
  });

  it("keeps a border's repeat unit and its edge whitespace (no trimming)", () => {
    const result = ok(
      importSvg(sample("border-with-whitespace.svg"), { kind: "horizontal-border" }),
    );
    const { drawing } = result.artwork;
    expect([drawing.width, drawing.height]).toEqual([48, 16]);
    const xs = drawing.shapes.flatMap((s) =>
      s.type === "polygon"
        ? s.points.map((p) => p[0])
        : s.type === "rect"
          ? [s.x, s.x + s.width]
          : [],
    );
    expect(Math.min(...xs)).toBe(6);
    expect(Math.max(...xs)).toBe(42);
    expect(drawing.shapes.map((s) => s.type)).toEqual(["polygon", "rect", "polygon"]);
    expect(result.artwork.color).toBe("#2f4b7c");

    const oracle: Inside = (x, y) =>
      insideShape({
        type: "polygon",
        points: [
          [6, 8],
          [14, 2],
          [22, 8],
          [14, 14],
        ],
      })(x, y) ||
      (x >= 22 && x <= 26 && y >= 7 && y <= 9) ||
      insideShape({
        type: "polygon",
        points: [
          [26, 8],
          [34, 2],
          [42, 8],
          [34, 14],
        ],
      })(x, y);
    expect(mismatches(drawing.shapes, 48, 16, oracle)).toBe(0);

    // The library renders it as a border with the full 48-unit tile.
    const asset = {
      schemaVersion: 1,
      kind: "horizontal-border",
      id: "import-check",
      revision: "r1",
      label: "Import check",
      repeatUnit: { width: drawing.width, height: drawing.height },
      shapes: drawing.shapes,
      color: { default: result.artwork.color },
      motifSize: { default: 48, min: 8, max: 192 },
      provenance: { kind: "development-fixture", author: "Test", note: "Unit test only." },
      review: { status: "not-reviewed" },
    } as const;
    expect(renderBorder(asset, { motifSize: 96 }).backgroundSize).toBe("96px 36px");
  });

  it("converts closed straight-line paths, absolute and relative, into polygons", () => {
    const result = ok(importSvg(sample("closed-path.svg"), { kind: "icon" }));
    expect(result.artwork.drawing.shapes).toEqual([
      {
        type: "polygon",
        points: [
          [4, 20],
          [12, 4],
          [20, 20],
        ],
      },
      {
        type: "polygon",
        points: [
          [9, 21],
          [15, 21],
          [15, 23],
          [9, 23],
        ],
      },
    ]);
    expect(result.notes).toEqual([]);
  });

  it("keeps the curved path's curves exactly", () => {
    const result = ok(importSvg(sample("curved-path.svg"), { kind: "icon" }));
    expect(result.artwork.counts).toEqual({ rect: 0, circle: 0, polygon: 0, outline: 1 });
    const [shape] = result.artwork.drawing.shapes;
    if (shape?.type !== "outline") throw new Error("expected an outline");
    expect(shape.contours).toHaveLength(1);
    expect(shape.contours[0]!.segments.some((s) => s[0] === "C")).toBe(true);
    expect(result.notes).toEqual([]);
  });

  it("keeps the hole of the compound path open", () => {
    const result = ok(importSvg(sample("path-with-hole.svg"), { kind: "icon" }));
    const [shape] = result.artwork.drawing.shapes;
    if (shape?.type !== "outline") throw new Error("expected an outline");
    expect(shape.contours.map((c) => c.hole)).toEqual([false, true]);
  });
});

/** The only shape of a one-element icon. */
function shapeOf(body: string): BorderShape {
  const { shapes } = ok(importSvg(svg(body), { kind: "icon" })).artwork.drawing;
  expect(shapes).toHaveLength(1);
  return shapes[0]!;
}
const codes = (body: string) =>
  fail(importSvg(svg(body), { kind: "icon" })).issues.map((i) => i.code);
const notes = (body: string) => ok(importSvg(svg(body), { kind: "icon" })).notes.map((n) => n.code);
const path = (d: string, attrs = "") => `<path fill="#000000" d="${d}" ${attrs}/>`;

describe("curves", () => {
  it("reads every curve command, absolute and relative, as the same curves", () => {
    const expected: BorderShape = {
      type: "outline",
      contours: [
        {
          start: [4, 12],
          segments: [
            ["C", 4, 6, 8, 4, 12, 4],
            ["C", 16, 4, 20, 6, 20, 12],
          ],
          hole: false,
        },
      ],
    };
    expect(shapeOf(path("M4 12C4 6 8 4 12 4C16 4 20 6 20 12Z"))).toEqual(expected);
    expect(shapeOf(path("M4 12c0-6 4-8 8-8s8 2 8 8z"))).toEqual(expected);
    expect(shapeOf(path("M4,12 C4,6,8,4,12,4 S20,6,20,12"))).toEqual(expected);
  });

  it("turns quadratic curves into the equal cubic ones", () => {
    const expected = shapeOf(path("M3 12C5 8 7 8 9 12C11 16 13 16 15 12L15 20L3 20Z"));
    expect(shapeOf(path("M3 12Q6 6 9 12T15 12V20H3Z"))).toEqual(expected);
    expect(shapeOf(path("M3 12q3-6 6 0t6 0v8h-12z"))).toEqual(expected);
    // T after another kind of command has no control point to mirror.
    const line = shapeOf(path("M3 12C5 8 7 8 9 12L12 12T15 12V20H3Z"));
    if (line.type !== "outline") throw new Error("expected an outline");
    expect(line.contours[0]!.segments[2]).toEqual(["C", 12, 12, 13, 12, 15, 12]);
  });

  it("applies transforms to control points", () => {
    const moved = shapeOf(path("M0 4C0 0 4 0 4 4Z", 'transform="translate(10 10) scale(2 1)"'));
    expect(moved).toEqual({
      type: "outline",
      contours: [{ start: [10, 14], segments: [["C", 10, 10, 18, 10, 18, 14]], hole: false }],
    });
  });

  it("converts arcs closely, says so, and reads compact arc flags", () => {
    const body = path("M12 4A8 8 0 0 1 12 20A8 8 0 0 1 12 4Z");
    expect(notes(body)).toEqual(["ARC_CONVERTED"]);
    const { shapes } = ok(importSvg(svg(body), { kind: "icon" })).artwork.drawing;
    expect(mismatches(shapes, 24, 24, (x, y) => (x - 12) ** 2 + (y - 12) ** 2 <= 64)).toBe(0);
    expect(shapeOf(path("M12 4a8 8 0 0112 0z", 'transform="translate(-6 4)"'))).toEqual(
      shapeOf(path("M12 4a8 8 0 0 1 12 0z", 'transform="translate(-6 4)"')),
    );
    // Large, and swept the other way: the bigger part of the circle.
    const large = shapeBounds(shapeOf(path("M12 4A8 8 0 1 0 20 12Z")));
    [4, 4, 20, 20].forEach((v, i) => expect(large[i]).toBeCloseTo(v, 3));
  });

  it("converts rounded rectangles, ellipses and stretched circles", () => {
    const { shapes } = ok(
      importSvg(svg('<rect x="2" y="4" width="20" height="16" rx="6" ry="4"/>'), { kind: "icon" }),
    ).artwork.drawing;
    const oracle: Inside = (x, y) => {
      if (x < 2 || x > 22 || y < 4 || y > 20) return false;
      const dx = Math.max(8 - x, x - 16, 0);
      const dy = Math.max(8 - y, y - 16, 0);
      return (dx / 6) ** 2 + (dy / 4) ** 2 <= 1;
    };
    expect(mismatches(shapes, 24, 24, oracle)).toBe(0);
    expect(notes('<rect fill="#000" width="9" height="9" rx="2"/>')).toEqual(["ARC_CONVERTED"]);

    // One radius sets both; both are limited to half the side.
    const same = shapeOf('<rect x="2" y="2" width="8" height="8" rx="3"/>');
    expect(shapeOf('<rect x="2" y="2" width="8" height="8" ry="3" rx="auto"/>')).toEqual(same);
    expect(shapeOf('<rect x="2" y="2" width="8" height="8" rx="99"/>')).toEqual(
      shapeOf('<rect x="2" y="2" width="8" height="8" rx="4"/>'),
    );
    expect(shapeOf('<rect x="2" y="2" width="8" height="8" rx="3" ry="0"/>').type).toBe("rect");

    const ellipse = shapeOf('<ellipse cx="12" cy="12" rx="8" ry="4"/>');
    expect(shapeBounds(ellipse)).toEqual([4, 8, 20, 16]);
    expect(shapeOf('<circle cx="6" cy="12" r="4" transform="scale(2 1)"/>')).toEqual(ellipse);
    expect(shapeOf('<ellipse cx="6" cy="6" rx="3" ry="3"/>')).toEqual({
      type: "circle",
      cx: 6,
      cy: 6,
      r: 3,
    });
  });

  it("measures curves, not control points, against the artboard", () => {
    expect(shapeOf(path("M4 8C4 -2 20 -2 20 8Z")).type).toBe("outline");
    expect(codes(path("M4 8C4 -4 20 -4 20 8Z"))).toEqual(["OUT_OF_BOUNDS"]);
  });

  it("limits the points of curved shapes", () => {
    const count = TECHNICAL_LIMITS.maxOutlineSegments;
    let d = "M0 0";
    for (let i = 1; i <= count; i += 1) d += `Q${i / 500} 1 ${i / 200} ${i % 2}`;
    expect(codes(path(`${d}L20 23Z`))).toEqual(["TOO_COMPLEX"]);
  });

  it("reports unreadable path data", () => {
    for (const d of [
      "L2 2",
      "M2 2X4 4",
      "M2 2C1 1 2 2",
      "M2 2L4 4Z5 5",
      "M2 2A4 4 0 2 0 8 8",
      "M1e999 0L2 2",
    ]) {
      expect(codes(path(d)), d).toEqual(["INVALID_VALUE"]);
    }
  });
});

describe("holes and fill rules", () => {
  const outer = "M2 2H22V22H2Z";
  const clockwise = "M8 8H16V16H8Z";
  const reversed = "M8 8V16H16V8Z";
  const holes = (body: string) => {
    const shape = shapeOf(body);
    return shape.type === "outline" ? shape.contours.map((c) => c.hole) : shape.type;
  };

  it("follows the file's fill rule", () => {
    expect(holes(path(outer + reversed))).toEqual([false, true]);
    expect(holes(path(outer + clockwise, 'fill-rule="evenodd"'))).toEqual([false, true]);
    expect(holes(path(reversed + outer, 'style="fill-rule:evenodd"'))).toEqual([true, false]);
    const inherited = `<g fill-rule="evenodd">${path(outer + clockwise)}</g>`;
    expect(holes(inherited)).toEqual([false, true]);
    // With `nonzero`, a part drawn the same way round changes nothing.
    expect(holes(path(outer + clockwise))).toEqual([false]);
    expect(notes(path(outer + clockwise))).toEqual(["SKIPPED_INVISIBLE"]);
  });

  it("keeps an island inside a hole", () => {
    const d = `${outer}${clockwise}M10 10H14V14H10Z`;
    expect(holes(path(d, 'fill-rule="evenodd"'))).toEqual([false, true, false]);
  });

  it("cuts out a hole joined to its outline by a bridge line", () => {
    const d = "M2 2H22V22H2V2L8 8C8 12 8 14 8 16H16V8H8Z";
    expect(holes(path(d))).toEqual([false, true]);
    // With straight lines only, one polygon draws the same thing.
    expect(holes(path("M2 2H22V22H2V2L8 8V16H16V8H8Z"))).toBe("polygon");
  });

  it("refuses crossings it cannot store exactly, with advice", () => {
    const overlap = "M2 2H14V14H2ZM10 10V22H22V10Z";
    for (const attrs of ["", 'fill-rule="evenodd"']) {
      expect(codes(path(overlap, attrs))).toEqual(["COMPOUND_PATH"]);
    }
    const eight = fail(importSvg(svg(path("M4 4C28 24 28 0 4 20Z")), { kind: "icon" }));
    expect(eight.issues.map((i) => i.code)).toEqual(["SELF_INTERSECTING"]);
    expect(eight.issues[0]!.fix).toMatch(/Unite/);
    // A hole across two parts that only touch lies in neither of them.
    const across = "M2 2H12V22H2ZM12 2H22V22H12ZM8 8V16H16V8Z";
    expect(codes(path(across))).toEqual(["COMPOUND_PATH"]);
  });

  it("joins overlapping parts drawn the same way round", () => {
    expect(holes(path("M2 2H14V14H2ZM10 10H22V22H10Z"))).toEqual([false, false]);
  });
});

describe("determinism", () => {
  it("produces identical geometry for the same file and options", () => {
    const a = importSvg(sample("icon-supported.svg"), { kind: "icon" });
    const b = importSvg(sample("icon-supported.svg"), { kind: "icon" });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const text = readFileSync(join(samples, "icon-supported.svg"), "utf8");
    expect(JSON.stringify(importSvg(text, { kind: "icon" }))).toBe(JSON.stringify(a));
    expect(CONVERTER_ID).toBe("kbach-khmer-svg-import/4");
  });
});

describe("untrusted input", () => {
  it("rejects malformed XML", () => {
    const result = fail(importSvg(svg('<rect width="2" height="2">'), { kind: "icon" }));
    expect(result.issues[0]!.code).toBe("MALFORMED_XML");
    expect(fail(importSvg("not xml at all", { kind: "icon" })).issues[0]!.code).toBe(
      "MALFORMED_XML",
    );
  });

  it("rejects DOCTYPE, entity declarations and undefined entities", () => {
    const doctype = `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "boom">]>${svg('<rect width="2" height="2"/>')}`;
    expect(fail(importSvg(doctype, { kind: "icon" })).issues[0]!.code).toBe("DOCTYPE");
    const entity = svg('<rect id="&x;" width="2" height="2"/>');
    expect(fail(importSvg(entity, { kind: "icon" })).issues[0]!.code).toBe("MALFORMED_XML");
  });

  it("rejects processing instructions such as style sheets", () => {
    const pi = `<?xml-stylesheet href="evil.css"?>${svg('<rect width="2" height="2"/>')}`;
    expect(fail(importSvg(pi, { kind: "icon" })).issues[0]!.code).toBe("PROCESSING_INSTRUCTION");
  });

  it("rejects scripts, event handlers, links, embedded HTML and images", () => {
    const cases: [string, string][] = [
      ['<script>alert(1)</script><rect width="2" height="2"/>', "SCRIPT"],
      ['<rect width="2" height="2" onclick="alert(1)"/>', "EVENT_HANDLER"],
      [
        '<rect width="2" height="2"/><image href="https://example.com/a.png" width="2" height="2"/>',
        "EMBEDDED_CONTENT",
      ],
      [
        '<foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject>',
        "EMBEDDED_CONTENT",
      ],
      ['<use href="#a"/><rect id="a" width="2" height="2"/>', "EXTERNAL_REFERENCE"],
      ['<rect width="2" height="2" fill="url(#g)"/>', "EXTERNAL_REFERENCE"],
      ['<rect width="2" height="2" style="fill:url(https://x/y)"/>', "EXTERNAL_REFERENCE"],
      ['<style>rect{fill:red}</style><rect width="2" height="2"/>', "UNSUPPORTED_STYLE"],
      ['<text x="2" y="10">Hi</text>', "TEXT"],
    ];
    for (const [body, code] of cases) {
      const result = fail(importSvg(svg(body), { kind: "icon" }));
      expect(
        result.issues.map((i) => i.code),
        body,
      ).toContain(code);
    }
  });

  it("checks the size before parsing", () => {
    const big = svg(`<!--${"x".repeat(IMPORT_LIMITS.maxBytes)}--><rect width="2" height="2"/>`);
    const result = fail(importSvg(big, { kind: "icon" }));
    expect(result.issues[0]!.code).toBe("FILE_TOO_LARGE");
  });

  it("rejects bytes that are not UTF-8", () => {
    const bytes = new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0xff, 0xfe]);
    expect(fail(importSvg(bytes, { kind: "icon" })).issues[0]!.code).toBe("NOT_UTF8");
  });

  it("rejects a root that is not an SVG element", () => {
    expect(fail(importSvg("<html/>", { kind: "icon" })).issues[0]!.code).toBe("NOT_SVG");
    expect(fail(importSvg('<svg viewBox="0 0 2 2"/>', { kind: "icon" })).issues[0]!.code).toBe(
      "NOT_SVG",
    );
  });
});

describe("appearance", () => {
  it("refuses several colors instead of replacing them with one", () => {
    const result = fail(
      importSvg(
        svg(
          '<rect width="4" height="4" fill="#ff0000"/><rect x="8" width="4" height="4" fill="#0000ff"/>',
        ),
        { kind: "icon" },
      ),
    );
    expect(result.issues.map((i) => i.code)).toEqual(["MULTIPLE_COLORS"]);
    expect(result.details.colors).toEqual(["#ff0000", "#0000ff"]);
    expect(result.issues[0]!.message).toContain("#ff0000");
  });

  it("resolves inherited fill and treats equal colors written differently as one", () => {
    const result = ok(
      importSvg(
        svg(
          '<g fill="#ABC"><rect width="4" height="4"/><g><circle cx="12" cy="12" r="2" fill="rgb(170, 187, 204)"/></g></g>',
        ),
        { kind: "icon" },
      ),
    );
    expect(result.artwork.color).toBe("#aabbcc");
    expect(result.artwork.drawing.shapes).toHaveLength(2);
  });

  it("applies the style attribute over presentation attributes", () => {
    const result = fail(
      importSvg(
        svg(
          '<rect width="4" height="4" fill="#000" style="fill:#f00"/><rect x="5" width="4" height="4"/>',
        ),
        {
          kind: "icon",
        },
      ),
    );
    expect(result.details.colors).toEqual(["#ff0000", "#000000"]);
  });

  it("refuses strokes, transparency, hidden content and unsupported styling", () => {
    const cases: [string, string][] = [
      ['<rect width="4" height="4" stroke="#000"/>', "STROKE"],
      ['<g stroke="#000" stroke-width="2"><rect width="4" height="4"/></g>', "STROKE"],
      ['<g opacity="0.5"><rect width="4" height="4"/></g>', "TRANSPARENCY"],
      ['<rect width="4" height="4" fill-opacity="0.4"/>', "TRANSPARENCY"],
      ['<rect width="4" height="4" fill="#00000080"/>', "TRANSPARENCY"],
      ['<g style="display:none"><rect width="4" height="4"/></g>', "HIDDEN_CONTENT"],
      ['<rect width="4" height="4" visibility="hidden"/>', "HIDDEN_CONTENT"],
      ['<rect width="4" height="4" style="mix-blend-mode:multiply"/>', "UNSUPPORTED_STYLE"],
      ['<rect width="4" height="4" fill="currentColor"/>', "UNSUPPORTED_COLOR"],
      ['<rect width="4" height="4" fill="hsl(0 0% 0%)"/>', "UNSUPPORTED_COLOR"],
      ['<rect width="4" height="4" rx="-1"/>', "INVALID_VALUE"],
      ['<ellipse cx="6" cy="6" rx="4" ry="-2"/>', "INVALID_VALUE"],
      ['<rect width="4mm" height="4"/>', "UNSUPPORTED_UNIT"],
      ['<polygon points="0,0 10,10 10,0 0,10"/>', "SELF_INTERSECTING"],
      ['<rect width="4" height="4" transform="perspective(2)"/>', "UNSUPPORTED_TRANSFORM"],
      ['<rect width="4" height="4" filter="none" foo="1"/>', "UNSUPPORTED_ATTRIBUTE"],
      ['<rect x="22" width="4" height="4"/>', "OUT_OF_BOUNDS"],
      ['<linearGradient id="g"/>', "UNSUPPORTED_ELEMENT"],
    ];
    for (const [body, code] of cases) {
      const result = fail(importSvg(svg(body), { kind: "icon" }));
      expect(
        result.issues.map((i) => i.code),
        body,
      ).toContain(code);
    }
  });

  it("skips invisible shapes with a note instead of silently", () => {
    const result = ok(
      importSvg(
        svg(
          '<rect width="24" height="24" fill="none"/><rect x="2" y="2" width="4" height="4" fill="#123456"/>',
        ),
        {
          kind: "icon",
        },
      ),
    );
    expect(result.artwork.drawing.shapes).toHaveLength(1);
    expect(result.notes.map((n) => n.code)).toEqual(["SKIPPED_INVISIBLE"]);
  });

  it("notes when SVG's default black fill applies", () => {
    const result = ok(importSvg(svg('<rect width="4" height="4"/>'), { kind: "icon" }));
    expect(result.artwork.color).toBe("#000000");
    expect(result.notes.map((n) => n.code)).toContain("DEFAULT_FILL");
  });

  it("reports an empty drawing", () => {
    expect(fail(importSvg(svg(""), { kind: "icon" })).issues[0]!.code).toBe("EMPTY");
  });
});

describe("drawing area and transforms", () => {
  it("uses the viewBox as the drawing area, moving its origin to 0,0", () => {
    const result = ok(
      importSvg(svg('<rect x="12" y="12" width="4" height="4"/>', 'viewBox="10 10 24 24"'), {
        kind: "icon",
      }),
    );
    expect(result.artwork.drawing.shapes).toEqual([
      { type: "rect", x: 2, y: 2, width: 4, height: 4 },
    ]);
  });

  it("requires a viewBox, and a square one for icons", () => {
    expect(
      fail(
        importSvg(svg('<rect width="4" height="4"/>', 'width="24" height="24"'), { kind: "icon" }),
      ).issues[0]!.code,
    ).toBe("MISSING_VIEWBOX");
    const wide = svg('<rect width="4" height="4"/>', 'viewBox="0 0 48 16"');
    expect(fail(importSvg(wide, { kind: "icon" })).issues[0]!.code).toBe("NOT_SQUARE");
    expect(importSvg(wide, { kind: "horizontal-border" }).ok).toBe(true);
  });

  it("applies exact transforms: translate keeps rectangles, rotate makes polygons", () => {
    const result = ok(
      importSvg(
        svg(
          '<g transform="translate(2 3)"><rect width="4" height="2"/></g>' +
            '<rect x="10" y="10" width="4" height="4" transform="rotate(90 12 12)"/>' +
            '<circle cx="2" cy="2" r="1" transform="translate(18 18) scale(2)"/>',
        ),
        { kind: "icon" },
      ),
    );
    expect(result.artwork.drawing.shapes).toEqual([
      { type: "rect", x: 2, y: 3, width: 4, height: 2 },
      {
        type: "polygon",
        points: [
          [14, 10],
          [14, 14],
          [10, 14],
          [10, 10],
        ],
      },
      { type: "circle", cx: 22, cy: 22, r: 2 },
    ]);
  });

  it("splits a compound path whose parts do not touch", () => {
    const result = ok(importSvg(svg('<path d="M2 2h4v4h-4z M10 2h4v4h-4z"/>'), { kind: "icon" }));
    expect(result.artwork.drawing.shapes).toHaveLength(2);
  });

  it("ignores editor data and metadata, with a note", () => {
    const inkscape = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" viewBox="0 0 24 24" inkscape:version="1.3"><sodipodi:namedview pagecolor="#ffffff"/><defs/><metadata>x</metadata><g inkscape:label="Layer 1" inkscape:groupmode="layer"><rect width="4" height="4" style="fill:#000000;fill-opacity:1;stroke:none;stroke-width:0.26"/></g></svg>`;
    const result = ok(importSvg(inkscape, { kind: "icon" }));
    expect(result.artwork.drawing.shapes).toHaveLength(1);
    expect(result.notes.map((n) => n.code)).toContain("IGNORED_EDITOR_DATA");
  });

  it("previews through the library renderer only", () => {
    const result = ok(importSvg(sample("icon-supported.svg"), { kind: "icon" }));
    const preview = renderDrawing(result.artwork.drawing, {
      color: result.artwork.color,
      width: 24,
    });
    expect(preview.svg).not.toContain("title");
    expect(preview.svg).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="#8b5e34" d="[^"]+"\/><\/svg>$/,
    );
  });
});
