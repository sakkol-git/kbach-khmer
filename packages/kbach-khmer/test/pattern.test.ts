import { describe, expect, it } from "vitest";
import {
  KbachKhmerError,
  TECHNICAL_LIMITS,
  exportPatternSvg,
  renderPattern,
  shapeBounds,
  validateBorderAsset,
  validatePatternAsset,
  type RepeatingPatternAsset,
} from "../src/index.js";
import { jasmineNetPattern } from "../src/studies/jasmine-net-pattern.js";
import { devBrickPattern } from "./fixtures/dev-brick-pattern.js";
import { devGeometricBorder } from "./fixtures/dev-geometric-border.js";

const fixture = devBrickPattern;

function expectError(fn: () => unknown, code: string, path: string): KbachKhmerError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(KbachKhmerError);
    const e = error as KbachKhmerError;
    expect([e.code, e.path]).toEqual([code, path]);
    return e;
  }
  throw new Error(`expected ${code} at ${path}, but nothing was thrown`);
}

const changed = (change: Record<string, unknown>) =>
  ({ ...structuredClone(fixture), ...change }) as unknown as RepeatingPatternAsset;

describe("validatePatternAsset", () => {
  it("accepts a pattern and returns the same object", () => {
    expect(validatePatternAsset(fixture)).toBe(fixture);
  });

  it("keeps patterns and borders apart", () => {
    const pattern = expectError(
      () => validatePatternAsset(devGeometricBorder),
      "INVALID_ASSET",
      "asset.kind",
    );
    expect(pattern.message).toContain('must be "repeating-pattern"');
    const border = expectError(() => validateBorderAsset(fixture), "INVALID_ASSET", "asset.kind");
    expect(border.message).toContain('must be "horizontal-border"');
  });

  it.each([
    [{ schemaVersion: 2 }, "UNSUPPORTED_SCHEMA_VERSION", "asset.schemaVersion"],
    [{ repeatUnit: { width: 40, height: 0 } }, "INVALID_ASSET", "asset.repeatUnit.height"],
    [{ repeatUnit: { width: 30, height: 20 } }, "INVALID_ASSET", "asset.shapes[0]"],
    [{ motifSize: { default: 300, min: 4, max: 200 } }, "INVALID_ASSET", "asset.motifSize.default"],
    [{ review: { status: "approved" } }, "INVALID_ASSET", "asset.review.status"],
    [{ axes: "both" }, "INVALID_ASSET", "asset.axes"],
  ])("rejects %j", (change, code, path) => {
    expectError(() => validatePatternAsset(changed(change)), code, path);
  });
});

describe("renderPattern", () => {
  it("gives CSS that repeats the tile in both directions", () => {
    const result = renderPattern(fixture, { color: "#1A2B3C", motifSize: 80 });
    expect(result).toMatchObject({
      assetId: "dev-brick-pattern",
      revision: "dev-1",
      color: "#1a2b3c",
      motifSize: 80,
      tileWidth: 80,
      tileHeight: 40,
      backgroundRepeat: "repeat",
      backgroundSize: "80px 40px",
      backgroundPosition: "left top",
    });
    expect(result.cssText).toBe(
      `background-image: ${result.backgroundImage}; background-repeat: repeat; ` +
        `background-size: 80px 40px; background-position: left top;`,
    );
  });

  it("leaves no space below the tile, so the next row joins it", () => {
    const { backgroundImage, tileSvg } = renderPattern(fixture);
    expect(decodeURIComponent(backgroundImage)).toBe(`url("data:image/svg+xml,${tileSvg}")`);
    expect(tileSvg).toContain('width="40" height="20" viewBox="0 0 40 20"');
  });

  it("uses the asset defaults and always gives the same output", () => {
    const result = renderPattern(fixture);
    expect([result.color, result.motifSize]).toEqual(["#7c3f2f", 40]);
    expect(renderPattern(fixture)).toEqual(result);
  });

  it.each([
    [{ motifSize: 201 }, "INVALID_OPTION", "options.motifSize"],
    [{ motifSize: Number.NaN }, "INVALID_OPTION", "options.motifSize"],
    [{ color: "red" }, "INVALID_OPTION", "options.color"],
    [{ width: 100 }, "UNKNOWN_OPTION", "options.width"],
  ])("rejects the options %j", (options, code, path) => {
    expectError(() => renderPattern(fixture, options as never), code, path);
  });
});

describe("exportPatternSvg", () => {
  /** The top-left corner of every first brick in the file. */
  const corners = (svg: string, height: number) =>
    [...svg.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) [\d.]+L[\d.]+ ([\d.]+)L/g)]
      .map((m) => m.slice(1).map(Number) as [number, number, number, number])
      .filter(([x1, y1, x2, y2]) => x2 - x1 === 38 && y2 - y1 === height)
      .map(([x, y]) => [x, y]);

  it("fills the area row by row and clips the last column and row", () => {
    const file = exportPatternSvg(fixture, { width: 100, height: 50 });
    expect(file).toMatchObject({ columns: 3, rows: 3, width: 100, height: 50 });
    expect(file.svg).toContain('width="100" height="50" viewBox="0 0 100 50"');
    expect(corners(file.svg, 8)).toEqual(
      [1, 21, 41].flatMap((y) => [1, 41, 81].map((x) => [x, y])),
    );
    expect(file.fileName).toBe("dev-brick-pattern_dev-1_100x50.svg");
    expect(file.mimeType).toBe("image/svg+xml");
  });

  it("moves circles down with their row", () => {
    const { svg } = exportPatternSvg(fixture, { width: 40, height: 40 });
    expect(svg.match(/M18 \d+A/g)).toEqual(["M18 5A", "M18 25A"]);
  });

  it("writes one path, without ids or references", () => {
    const { svg } = exportPatternSvg(fixture, { width: 400, height: 400 });
    expect(svg.match(/<path/g)).toHaveLength(1);
    expect(svg).not.toMatch(/\bid=|href|url\(|<pattern|<use/);
  });

  it.each([
    [undefined, "options.width"],
    [{ height: 10 }, "options.width"],
    [{ width: 10 }, "options.height"],
    [{ width: 10.5, height: 10 }, "options.width"],
    [{ width: 10, height: 8193 }, "options.height"],
  ])("rejects the size %j", (options, path) => {
    expectError(() => exportPatternSvg(fixture, options as never), "INVALID_OPTION", path);
  });

  it("refuses a file above the size limit before drawing every repeat", () => {
    const max = TECHNICAL_LIMITS.maxExportDimension;
    // 0.0008 px high rows: billions of repeats, far too many to list first.
    const flat = changed({
      repeatUnit: { width: 10_000, height: 2 },
      shapes: [{ type: "rect", x: 0, y: 0, width: 5000, height: 1 }],
    });
    const error = expectError(
      () => exportPatternSvg(flat, { width: max, height: max, motifSize: 4 }),
      "EXPORT_TOO_LARGE",
      "options.width",
    );
    expect(error.message).toContain("smaller area");
  });
});

describe("jasmine net pattern", () => {
  it("cuts no shape at an edge, so its joins cannot show", () => {
    const { width, height } = jasmineNetPattern.repeatUnit;
    for (const shape of jasmineNetPattern.shapes) {
      const [minX, minY, maxX, maxY] = shapeBounds(shape);
      expect(Math.min(minX, minY, width - maxX, height - maxY)).toBeGreaterThan(0);
    }
  });

  it("has a square unit, so whole motif sizes give whole tiles", () => {
    const { tileWidth, tileHeight } = renderPattern(jasmineNetPattern, { motifSize: 97 });
    expect([tileWidth, tileHeight]).toEqual([97, 97]);
  });
});
