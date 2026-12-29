import { describe, expect, it } from "vitest";
import {
  KbachKhmerError,
  TECHNICAL_LIMITS,
  exportBorderSvg,
  renderBorder,
  validateBorderAsset,
  type HorizontalBorderAsset,
} from "../src/index.js";
import { devGeometricBorder } from "../src/fixtures/dev-geometric-border.js";

const fixture = devGeometricBorder;

/** Deep-clone the fixture and apply a mutation, for invalid-asset tests. */
function mutated(mutate: (asset: Record<string, unknown>) => void): HorizontalBorderAsset {
  const copy = structuredClone(fixture) as unknown as Record<string, unknown>;
  mutate(copy);
  return copy as unknown as HorizontalBorderAsset;
}

function decodeDataUrl(backgroundImage: string): string {
  const match = /^url\("data:image\/svg\+xml,([^"]*)"\)$/.exec(backgroundImage);
  expect(match).not.toBeNull();
  return decodeURIComponent(match![1]!);
}

function expectError(fn: () => unknown, code: string, path: string): KbachKhmerError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(KbachKhmerError);
    const e = error as KbachKhmerError;
    expect(e.code).toBe(code);
    expect(e.path).toBe(path);
    expect(e.message).toContain(path);
    return e;
  }
  throw new Error(`expected ${code} at ${path}, but nothing was thrown`);
}

describe("development fixture", () => {
  it("is a valid schema v1 asset that is clearly marked as an unreviewed fixture", () => {
    expect(validateBorderAsset(fixture)).toBe(fixture);
    expect(fixture.provenance.kind).toBe("development-fixture");
    expect(fixture.review.status).toBe("not-reviewed");
    expect(fixture.label).toMatch(/not Khmer artwork/);
  });
});

describe("renderBorder", () => {
  it("renders the asset defaults", () => {
    const result = renderBorder(fixture);
    expect(result.assetId).toBe("dev-geometric-border");
    expect(result.revision).toBe("dev-1");
    expect(result.color).toBe("#8b5e34");
    expect(result.motifSize).toBe(48);
    expect(result.tileWidth).toBe(48);
    expect(result.tileHeight).toBe(16);
    expect(result.backgroundRepeat).toBe("repeat-x");
    expect(result.backgroundSize).toBe("48px 20px");
    expect(result.backgroundPosition).toBe("left top");
    expect(result.height).toBe("16px");
  });

  it("applies custom color and motif size, preserving the aspect ratio", () => {
    const result = renderBorder(fixture, { color: "#1A2B3C", motifSize: 96 });
    expect(result.color).toBe("#1a2b3c");
    expect(result.tileWidth).toBe(96);
    expect(result.tileHeight).toBe(32);
    expect(result.tileWidth / result.tileHeight).toBeCloseTo(48 / 16, 12);
    expect(result.tileSvg).toContain('fill="#1a2b3c"');
    expect(result.tileSvg).not.toContain("#8b5e34");
  });

  it("supports fractional motif sizes with stable rounding", () => {
    const result = renderBorder(fixture, { motifSize: 47.3 });
    expect(result.tileHeight).toBeCloseTo(47.3 / 3, 12);
    expect(result.backgroundSize).toBe("47.3px 20px");
    expect(result.height).toBe("15.7667px");
    expect(result.tileSvg).toContain('width="47.3" height="15.7667"');
  });

  it("produces a single tile SVG with namespace, viewBox and explicit size", () => {
    const { tileSvg } = renderBorder(fixture, { motifSize: 24 });
    expect(tileSvg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" ')).toBe(true);
    expect(tileSvg).toContain('width="24" height="8" viewBox="0 0 48 16"');
    expect(tileSvg).not.toMatch(/\bid=/);
    expect(tileSvg).not.toMatch(/<script|href|on[a-z]+=/i);
    // One copy of the repeat unit as a single path: two rules, three polygons, two dots.
    expect(tileSvg.match(/<path /g)).toHaveLength(1);
    expect(tileSvg.match(/M/g)).toHaveLength(7);
    expect(tileSvg).toContain('d="M0 0L48 0L48 1.5L0 1.5Z');
    expect(tileSvg).toContain("M10.5 8A1.5 1.5 0 1 1 13.5 8A1.5 1.5 0 1 1 10.5 8Z");
  });

  it("winds every subpath clockwise so overlapping shapes form a union", () => {
    const counterClockwise = mutated((a) => {
      a.shapes = [
        {
          type: "polygon",
          points: [
            [0, 0],
            [0, 10],
            [10, 10],
          ],
        },
      ];
    });
    expect(renderBorder(counterClockwise).tileSvg).toContain('d="M10 10L0 10L0 0Z"');
  });

  it("encodes the tile as a self-contained CSS data URL", () => {
    const result = renderBorder(fixture, { color: "#ABCDEF" });
    const decoded = decodeDataUrl(result.backgroundImage);
    expect(decoded).toContain('fill="#abcdef"');
    const encoded = result.backgroundImage.slice('url("'.length, -'")'.length);
    // Characters that would break a CSS string, an HTML attribute or a URL fragment.
    expect(encoded).not.toMatch(/["'\\<>#\s]/);
    expect(result.backgroundImage).not.toMatch(/https?:\/\/(?!www\.w3\.org%2F2000%2Fsvg)/);
  });

  it.each([24, 33.3, 48, 71.3, 96])(
    "leaves space below the drawing at %s px, so no edge shows on the other side",
    (motifSize) => {
      const result = renderBorder(fixture, { motifSize });
      const image = decodeDataUrl(result.backgroundImage);
      const read = (svg: string) =>
        /width="([\d.]+)" height="([\d.]+)" viewBox="0 0 ([\d.]+) ([\d.]+)"/
          .exec(svg)!
          .slice(1)
          .map(Number) as [number, number, number, number];
      const [width, height, viewWidth, viewHeight] = read(image);
      expect(result.backgroundSize).toBe(`${width}px ${height}px`);
      expect(Number.isInteger(height)).toBe(true);
      expect(height - result.tileHeight).toBeGreaterThanOrEqual(4);
      expect(height - result.tileHeight).toBeLessThan(5);
      // Same scale and the same path: the drawing itself does not change.
      expect(viewWidth).toBe(fixture.repeatUnit.width);
      expect(viewHeight / viewWidth).toBeCloseTo(height / width, 5);
      const path = (svg: string) => svg.slice(svg.indexOf("<path"));
      expect(path(image)).toBe(path(result.tileSvg));
      expect(read(result.tileSvg)[3]).toBe(fixture.repeatUnit.height);
    },
  );

  it("produces a complete CSS declaration block", () => {
    const r = renderBorder(fixture);
    expect(r.cssText).toBe(
      `background-image: ${r.backgroundImage}; background-repeat: repeat-x; ` +
        `background-size: 48px 20px; background-position: left top; height: 16px;`,
    );
  });

  it("is deterministic for the same asset revision and options", () => {
    const a = renderBorder(fixture, { color: "#112233", motifSize: 33.3333 });
    const b = renderBorder(structuredClone(fixture), { motifSize: 33.3333, color: "#112233" });
    expect(b).toEqual(a);
    expect(Object.isFrozen(a)).toBe(true);
  });

  it("renders different assets on one page without shared ids", () => {
    const other = mutated((a) => {
      a.id = "dev-other-border";
    });
    const one = renderBorder(fixture).tileSvg;
    const two = renderBorder(other).tileSvg;
    expect(`${one}${two}`).not.toMatch(/\bid=/);
  });

  it.each<[unknown, string]>([
    ["#fff", "short hex"],
    ["8B5E34", "missing #"],
    ["#8B5E3G", "non-hex digit"],
    ["red", "named color"],
    ["rgb(0,0,0)", "functional notation"],
    ['#000000"/><script>', "markup injection"],
    [123, "number"],
    [null, "null"],
  ])("rejects color %j (%s)", (color: unknown) => {
    const e = expectError(
      () => renderBorder(fixture, { color: color as string }),
      "INVALID_OPTION",
      "options.color",
    );
    expect(e.message).toContain("#RRGGBB");
  });

  it.each([
    [Number.NaN],
    [Number.POSITIVE_INFINITY],
    [Number.NEGATIVE_INFINITY],
    ["48"],
    [0],
    [-48],
    [11.99],
    [192.01],
  ])("rejects motifSize %j", (motifSize) => {
    expectError(
      () => renderBorder(fixture, { motifSize: motifSize as number }),
      "INVALID_OPTION",
      "options.motifSize",
    );
  });

  it("accepts the bounds of the asset's motif size range", () => {
    expect(renderBorder(fixture, { motifSize: 12 }).tileHeight).toBe(4);
    expect(renderBorder(fixture, { motifSize: 192 }).tileHeight).toBe(64);
  });

  it("rejects unknown and non-object options", () => {
    expectError(
      () => renderBorder(fixture, { colour: "#000000" } as never),
      "UNKNOWN_OPTION",
      "options.colour",
    );
    expectError(() => renderBorder(fixture, "big" as never), "INVALID_OPTION", "options");
    expectError(() => renderBorder(fixture, null as never), "INVALID_OPTION", "options");
  });
});

describe("exportBorderSvg", () => {
  it("exports a complete border with explicit dimensions and repetition", () => {
    const result = exportBorderSvg(fixture, { width: 1280 });
    expect(result.width).toBe(1280);
    expect(result.height).toBe(16);
    expect(result.tileCount).toBe(Math.ceil(1280 / 48)); // 27; the last is clipped
    expect(result.mimeType).toBe("image/svg+xml");
    expect(result.fileName).toBe("dev-geometric-border_dev-1_1280x16.svg");
    expect(result.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" ')).toBe(true);
    expect(result.svg).toContain('width="1280" height="16" viewBox="0 0 1280 16"');
    // One path containing every shape of all 27 repeat units, in output pixels.
    expect(result.svg.match(/<path /g)).toHaveLength(1);
    expect(result.svg.match(/M/g)).toHaveLength(27 * 7);
    expect(result.svg).toContain('d="M0 0L48 0L48 1.5L0 1.5Z');
    // The 27th unit starts at 26 × 48 = 1248 and is clipped at 1280.
    expect(result.svg).toContain("M1248 0L1296 0L1296 1.5L1248 1.5Z");
    expect(result.svg).not.toContain("M1296 0");
  });

  it("differs from a single tile and handles widths ending inside a repeat", () => {
    const tile = renderBorder(fixture, { motifSize: 47.3 });
    const full = exportBorderSvg(fixture, { motifSize: 47.3, width: 360, height: 20 });
    expect(full.svg).not.toBe(tile.tileSvg);
    expect(full.tileCount).toBe(8); // 7 × 47.3 = 331.1, so an 8th, clipped tile is needed
    // The 8th unit starts at 7 × 47.3 = 331.1 and its top rule is 47.3px wide.
    expect(full.svg).toContain("M331.1 0L378.4 0L378.4 1.4781L331.1 1.4781Z");
    expect(full.svg).toContain('viewBox="0 0 360 20"');
  });

  it("uses the requested color and is deterministic", () => {
    const a = exportBorderSvg(fixture, { color: "#0A0B0C", width: 200, height: 40 });
    const b = exportBorderSvg(fixture, { width: 200, height: 40, color: "#0a0b0c" });
    expect(a.svg).toBe(b.svg);
    expect(a.svg).toContain('<path fill="#0a0b0c" d="');
    expect(a.svg).not.toMatch(/\bid=/);
  });

  it.each([
    [{}, "options.width"],
    [{ width: 0 }, "options.width"],
    [{ width: 100.5 }, "options.width"],
    [{ width: Number.NaN }, "options.width"],
    [{ width: TECHNICAL_LIMITS.maxExportDimension + 1 }, "options.width"],
    [{ width: 100, height: 0 }, "options.height"],
    [{ width: 100, height: Number.POSITIVE_INFINITY }, "options.height"],
    [{ width: 100, height: "16" }, "options.height"],
  ])("rejects export dimensions %j", (options, path) => {
    expectError(() => exportBorderSvg(fixture, options as never), "INVALID_OPTION", path);
  });

  it("rejects a missing options object and unknown options", () => {
    expectError(
      () => exportBorderSvg(fixture, undefined as never),
      "INVALID_OPTION",
      "options.width",
    );
    expectError(
      () => exportBorderSvg(fixture, { width: 10, scale: 2 } as never),
      "UNKNOWN_OPTION",
      "options.scale",
    );
  });

  it("accepts the maximum export size", () => {
    const max = TECHNICAL_LIMITS.maxExportDimension;
    const result = exportBorderSvg(fixture, { width: max, height: max, motifSize: 12 });
    expect(result.tileCount).toBe(Math.ceil(max / 12));
  });
});

describe("asset validation", () => {
  it("rejects unsupported schema versions before other checks", () => {
    for (const version of [0, 2, "1", undefined]) {
      expectError(
        () =>
          renderBorder(
            mutated((a) => {
              a.schemaVersion = version;
              delete a.shapes;
            }),
          ),
        "UNSUPPORTED_SCHEMA_VERSION",
        "asset.schemaVersion",
      );
    }
  });

  it.each<[string, (a: Record<string, unknown>) => void, string]>([
    ["non-object asset", () => undefined, "asset"],
    ["wrong kind", (a) => (a.kind = "corner"), "asset.kind"],
    ["missing field", (a) => delete a.label, "asset.label"],
    ["extra field", (a) => (a.svg = "<svg/>"), "asset.svg"],
    ["bad id", (a) => (a.id = "Pilot Border"), "asset.id"],
    ["empty revision", (a) => (a.revision = " "), "asset.revision"],
    [
      "zero repeat width",
      (a) => ((a.repeatUnit as { width: number }).width = 0),
      "asset.repeatUnit.width",
    ],
    [
      "non-finite repeat height",
      (a) => ((a.repeatUnit as { height: number }).height = Number.NaN),
      "asset.repeatUnit.height",
    ],
    ["no shapes", (a) => (a.shapes = []), "asset.shapes"],
    ["unknown shape", (a) => (a.shapes = [{ type: "path", d: "M0 0" }]), "asset.shapes[0].type"],
    [
      "rect outside unit",
      (a) => (a.shapes = [{ type: "rect", x: 40, y: 0, width: 10, height: 1 }]),
      "asset.shapes[0]",
    ],
    [
      "polygon point outside unit",
      (a) =>
        (a.shapes = [
          {
            type: "polygon",
            points: [
              [0, 0],
              [49, 0],
              [0, 1],
            ],
          },
        ]),
      "asset.shapes[0].points[1][0]",
    ],
    [
      "too few polygon points",
      (a) =>
        (a.shapes = [
          {
            type: "polygon",
            points: [
              [0, 0],
              [1, 1],
            ],
          },
        ]),
      "asset.shapes[0].points",
    ],
    [
      "circle crossing the edge",
      (a) => (a.shapes = [{ type: "circle", cx: 1, cy: 8, r: 2 }]),
      "asset.shapes[0]",
    ],
    [
      "extra shape attribute",
      (a) => (a.shapes = [{ type: "circle", cx: 8, cy: 8, r: 2, onload: "x" }]),
      "asset.shapes[0].onload",
    ],
    [
      "invalid default color",
      (a) => ((a.color as { default: string }).default = "brown"),
      "asset.color.default",
    ],
    [
      "motif range beyond technical limits",
      (a) => ((a.motifSize as { max: number }).max = TECHNICAL_LIMITS.maxMotifSize + 1),
      "asset.motifSize.max",
    ],
    [
      "default outside motif range",
      (a) => ((a.motifSize as { default: number }).default = 500),
      "asset.motifSize.default",
    ],
    [
      "unknown provenance",
      (a) => ((a.provenance as { kind: string }).kind = "museum"),
      "asset.provenance.kind",
    ],
    [
      "fixture claiming approval",
      (a) => ((a.review as { status: string }).status = "approved"),
      "asset.review.status",
    ],
  ])("rejects a malformed definition: %s", (_name, mutate, path) => {
    const asset = _name === "non-object asset" ? (null as never) : mutated(mutate);
    expectError(() => renderBorder(asset), "INVALID_ASSET", path);
  });

  it("does not change the asset definition", () => {
    const before = structuredClone(fixture);
    renderBorder(fixture, { color: "#000000", motifSize: 20 });
    exportBorderSvg(fixture, { width: 100 });
    expect(fixture).toEqual(before);
  });
});

describe("additional development fixtures", () => {
  it("are valid, unreviewed fixtures that render at their defaults", async () => {
    const { devSteppedBorder } = await import("../src/fixtures/dev-stepped-border.js");
    const { devDottedBorder } = await import("../src/fixtures/dev-dotted-border.js");
    const { devCurvedBorder } = await import("../src/fixtures/dev-curved-border.js");
    for (const asset of [devSteppedBorder, devDottedBorder, devCurvedBorder]) {
      expect(validateBorderAsset(asset)).toBe(asset);
      expect(asset.provenance.kind).toBe("development-fixture");
      expect(asset.review.status).toBe("not-reviewed");
      expect(asset.label).toMatch(/not Khmer artwork/);
      const result = renderBorder(asset);
      expect(result.tileWidth / result.tileHeight).toBeCloseTo(
        asset.repeatUnit.width / asset.repeatUnit.height,
        12,
      );
    }
  });
});
