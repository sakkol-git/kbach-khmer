import { describe, expect, it } from "vitest";
import {
  KbachKhmerError,
  TECHNICAL_LIMITS,
  renderBorder,
  renderIcon,
  validateIconAsset,
  type IconAsset,
} from "../src/index.js";
import { devBook } from "../src/fixtures/dev-book.js";
import { devDoorway } from "../src/fixtures/dev-doorway.js";
import { devGeometricBorder } from "../src/fixtures/dev-geometric-border.js";
import { devWovenTile } from "../src/fixtures/dev-woven-tile.js";

const ICONS = [devDoorway, devBook, devWovenTile] as const;

function mutated(mutate: (asset: Record<string, unknown>) => void): IconAsset {
  const copy = structuredClone(devDoorway) as unknown as Record<string, unknown>;
  mutate(copy);
  return copy as unknown as IconAsset;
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

describe("icon development fixtures", () => {
  it("are valid, unreviewed, clearly labelled fixtures with distinct ids", () => {
    for (const icon of ICONS) {
      expect(validateIconAsset(icon)).toBe(icon);
      expect(icon.kind).toBe("icon");
      expect(icon.provenance.kind).toBe("development-fixture");
      expect(icon.review.status).toBe("not-reviewed");
      expect(icon.id.startsWith("dev-")).toBe(true);
      expect(icon.label).toMatch(/test fixture, not Khmer artwork/);
      expect(icon.size.default).toBe(24);
    }
    expect(new Set(ICONS.map((icon) => icon.id)).size).toBe(ICONS.length);
    expect(ICONS.map((icon) => icon.purpose)).toEqual(["functional", "functional", "decorative"]);
  });

  it("render to different drawings", () => {
    const paths = ICONS.map((icon) => /\sd="([^"]+)"/.exec(renderIcon(icon).svg)?.[1]);
    expect(new Set(paths).size).toBe(ICONS.length);
  });
});

describe("renderIcon", () => {
  it("renders the documented defaults: 24 px square, asset color, hidden from assistive technology", () => {
    const r = renderIcon(devDoorway);
    expect(r).toMatchObject({
      assetId: "dev-doorway",
      revision: "dev-1",
      purpose: "functional",
      color: "#8b5e34",
      size: 24,
      width: 24,
      height: 24,
      mimeType: "image/svg+xml",
      fileName: "dev-doorway_dev-1_24px.svg",
    });
    expect(r.svg).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">' +
        '<path fill="#8b5e34" d="M4 21L4 10L6 10L6 7L9 7L9 4L15 4L15 7L18 7L18 10L20 10L20 21L15 21L15 14L12 11L9 14L9 21ZM2 21L22 21L22 22.5L2 22.5Z"/></svg>',
    );
    expect(Object.isFrozen(r)).toBe(true);
  });

  it("matches the README example", () => {
    const { svg } = renderIcon(devDoorway, { size: 24, color: "#8B5E34" });
    expect(svg).toContain('width="24" height="24" viewBox="0 0 24 24"');
    expect(svg).toContain('fill="#8b5e34"');
  });

  it("scales proportionally: only width and height change with size", () => {
    const small = renderIcon(devBook, { size: 16 });
    for (const size of [24, 32, 48, 256]) {
      const r = renderIcon(devBook, { size });
      expect(r.width).toBe(size);
      expect(r.height).toBe(size);
      expect(r.svg).toContain('viewBox="0 0 24 24"');
      expect(r.svg.replace(/width="\d+" height="\d+"/, "")).toBe(
        small.svg.replace(/width="\d+" height="\d+"/, ""),
      );
      expect(r.fileName).toBe(`dev-book_dev-1_${size}px.svg`);
    }
  });

  it("uses one normalized color for the whole drawing", () => {
    const r = renderIcon(devWovenTile, { color: "#ABCDEF" });
    expect(r.color).toBe("#abcdef");
    expect(r.svg.match(/fill="/g)).toHaveLength(1);
    expect(r.svg).toContain('fill="#abcdef"');
  });

  it("is a single self-contained path with no ids, styles, scripts or external references", () => {
    for (const icon of ICONS) {
      const { svg } = renderIcon(icon);
      expect(svg.match(/<path /g)).toHaveLength(1);
      expect(svg).not.toMatch(/\sid=|<style|<script|href|url\(|<image/);
    }
  });

  it("adds role and accessible name when a label is given, escaping it", () => {
    const r = renderIcon(devBook, { label: '  Read "chapter" <1> & more  ' });
    expect(r.svg).toContain(
      'role="img" aria-label="Read &quot;chapter&quot; &lt;1&gt; &amp; more"',
    );
    expect(r.svg).not.toContain("aria-hidden");
  });

  it("encodes the SVG as a self-contained CSS data URL", () => {
    const r = renderIcon(devDoorway);
    const match = /^url\("data:image\/svg\+xml,([^"]*)"\)$/.exec(r.dataUrl);
    expect(match).not.toBeNull();
    expect(decodeURIComponent(match![1]!)).toBe(r.svg);
  });

  it("is deterministic and does not change the asset", () => {
    const before = structuredClone(devWovenTile);
    const a = renderIcon(devWovenTile, { size: 48, color: "#112233", label: "Pattern" });
    const b = renderIcon(devWovenTile, { size: 48, color: "#112233", label: "Pattern" });
    expect(a).toEqual(b);
    expect(devWovenTile).toEqual(before);
  });

  it("accepts the bounds of the asset's size range", () => {
    expect(renderIcon(devDoorway, { size: devDoorway.size.min }).size).toBe(16);
    expect(renderIcon(devDoorway, { size: devDoorway.size.max }).size).toBe(256);
  });

  it("rejects invalid sizes clearly", () => {
    for (const size of [15, 257, 0, -24, 24.5, Number.NaN, Infinity]) {
      const e = expectError(
        () => renderIcon(devDoorway, { size }),
        "INVALID_OPTION",
        "options.size",
      );
      expect(e.message.length).toBeGreaterThan(20);
    }
    expectError(
      () => renderIcon(devDoorway, { size: "24" as unknown as number }),
      "INVALID_OPTION",
      "options.size",
    );
  });

  it("rejects invalid colors", () => {
    for (const color of ["red", "#abc", "#12345g", "8b5e34", "", "#8b5e34;fill:url(x)"]) {
      expectError(() => renderIcon(devDoorway, { color }), "INVALID_OPTION", "options.color");
    }
  });

  it("rejects empty, non-string and overlong labels", () => {
    for (const label of ["", "   ", 7 as unknown as string, "x".repeat(201)]) {
      expectError(() => renderIcon(devDoorway, { label }), "INVALID_OPTION", "options.label");
    }
  });

  it("rejects unknown and non-object options", () => {
    expectError(
      () => renderIcon(devDoorway, { motifSize: 24 } as never),
      "UNKNOWN_OPTION",
      "options.motifSize",
    );
    expectError(() => renderIcon(devDoorway, "big" as never), "INVALID_OPTION", "options");
  });

  it("does not accept a border asset, and renderBorder does not accept an icon", () => {
    expect(() => renderIcon(devGeometricBorder as never)).toThrow(KbachKhmerError);
    expect(() => renderBorder(devDoorway as never)).toThrow(KbachKhmerError);
  });
});

describe("icon asset validation", () => {
  it("rejects an unsupported schema version first", () => {
    expectError(
      () => validateIconAsset(mutated((a) => ((a.schemaVersion = 2), (a.kind = "nope")))),
      "UNSUPPORTED_SCHEMA_VERSION",
      "asset.schemaVersion",
    );
  });

  it("rejects malformed definitions with a path to the problem", () => {
    const cases: [(a: Record<string, unknown>) => void, string][] = [
      [(a) => (a.kind = "border"), "kind"],
      [(a) => (a.extra = true), "extra"],
      [(a) => (a.grid = 0), "grid"],
      [(a) => (a.grid = TECHNICAL_LIMITS.maxIconGrid + 1), "grid"],
      [(a) => (a.purpose = "ornament"), "purpose"],
      [(a) => (a.color = { default: "brown" }), "color.default"],
      [(a) => (a.size = { default: 24, min: 4, max: 256 }), "size.min"],
      [(a) => (a.size = { default: 24, min: 16, max: 4096 }), "size.max"],
      [(a) => (a.size = { default: 300, min: 16, max: 256 }), "size.default"],
      [(a) => (a.shapes = []), "shapes"],
      [(a) => (a.shapes = [{ type: "rect", x: 20, y: 0, width: 10, height: 2 }]), "shapes[0]"],
      [(a) => (a.review = { status: "approved" }), "review.status"],
    ];
    for (const [mutate, path] of cases) {
      let thrown: unknown;
      try {
        validateIconAsset(mutated(mutate));
      } catch (error) {
        thrown = error;
      }
      expect(thrown, path).toBeInstanceOf(KbachKhmerError);
      expect((thrown as KbachKhmerError).path.startsWith(`asset.${path}`), path).toBe(true);
    }
  });
});
