import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderBorder, renderDrawing, validateDrawing, type BorderShape } from "kbach-khmer";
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
          if (yi > y !== yj > y && x < xj + ((y - yi) * (xi - xj)) / (yj - yi)) inside = !inside;
        }
        return inside;
      };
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
    expect(result.artwork.counts).toEqual({ rect: 3, circle: 1, polygon: 1 });
    expect(validateDrawing(result.artwork.drawing)).toBe(result.artwork.drawing);

    const oracle: Inside = (x, y) =>
      (x >= 4 && x <= 7 && y >= 11 && y <= 20) ||
      (x >= 17 && x <= 20 && y >= 11 && y <= 20) ||
      triangle(12, 3, 21, 10, 3, 10)(x, y) ||
      (x - 12) ** 2 + (y - 15) ** 2 <= 4 ||
      (x >= 2 && x <= 22 && y >= 20 && y <= 22);
    expect(mismatches(result.artwork.drawing.shapes, 24, 24, oracle)).toBe(0);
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
    expect(renderBorder(asset, { motifSize: 96 }).backgroundSize).toBe("96px 32px");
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

  it("refuses the curved path, naming the element and segment", () => {
    const result = fail(importSvg(sample("unsupported-curve.svg"), { kind: "icon" }));
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({
      code: "CURVE",
      element: '<path id="leaf">',
      attribute: "d",
      line: 4,
    });
    expect(result.issues[0]!.message).toContain("(C)");
    expect(result.issues[0]!.fix).toMatch(/straight segments/);
    expect(result.details.colors).toEqual(["#3b7a2a"]);
    expect(result.details.viewBox).toEqual({ minX: 0, minY: 0, width: 24, height: 24 });
  });

  it("refuses the compound path with a hole instead of filling the hole", () => {
    const result = fail(importSvg(sample("unsupported-compound.svg"), { kind: "icon" }));
    expect(result.issues.map((i) => i.code)).toEqual(["COMPOUND_PATH"]);
    expect(result.issues[0]!.element).toBe('<path id="frame">');
  });
});

describe("determinism", () => {
  it("produces identical geometry for the same file and options", () => {
    const a = importSvg(sample("icon-supported.svg"), { kind: "icon" });
    const b = importSvg(sample("icon-supported.svg"), { kind: "icon" });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const text = readFileSync(join(samples, "icon-supported.svg"), "utf8");
    expect(JSON.stringify(importSvg(text, { kind: "icon" }))).toBe(JSON.stringify(a));
    expect(CONVERTER_ID).toBe("kbach-khmer-svg-import/1");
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
      ['<rect width="4" height="4" rx="1"/>', "ROUNDED_CORNERS"],
      ['<ellipse cx="6" cy="6" rx="4" ry="2"/>', "ELLIPSE"],
      ['<rect width="4mm" height="4"/>', "UNSUPPORTED_UNIT"],
      ['<polygon points="0,0 10,10 10,0 0,10"/>', "SELF_INTERSECTING"],
      ['<circle cx="6" cy="6" r="2" transform="scale(2 1)"/>', "UNSUPPORTED_TRANSFORM"],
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
