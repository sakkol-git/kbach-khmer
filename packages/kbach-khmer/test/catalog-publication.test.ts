import { describe, expect, it } from "vitest";
import {
  KbachKhmerError,
  exportBorderSvg,
  renderBorder,
  renderIcon,
  validateBorderAsset,
  validateIconAsset,
  type HorizontalBorderAsset,
  type IconAsset,
} from "../src/index.js";

const SHA = "f3aac616b9e178a04ba74f64ad8111475d7c99ca53d255904fa1c1ef7024fd28";

const provenance = {
  kind: "catalog-publication",
  publication: "gate-icon/r2",
  sourceSha256: SHA,
  publishedAt: "2026-12-08T04:00:00.123456Z",
  note: "Published to the catalog after workflow review. Not a cultural review.",
} as const;

const icon: IconAsset = {
  schemaVersion: 1,
  kind: "icon",
  id: "gate-icon",
  revision: "r2",
  label: "Gate",
  grid: 24,
  shapes: [
    { type: "rect", x: 4, y: 11, width: 3, height: 9 },
    { type: "circle", cx: 12, cy: 15, r: 2 },
  ],
  purpose: "decorative",
  color: { default: "#8b5e34" },
  size: { default: 24, min: 16, max: 256 },
  provenance,
  review: { status: "not-reviewed" },
};

const border: HorizontalBorderAsset = {
  schemaVersion: 1,
  kind: "horizontal-border",
  id: "diamond-band",
  revision: "r1",
  label: "Diamond band",
  repeatUnit: { width: 48, height: 16 },
  shapes: [
    {
      type: "polygon",
      points: [
        [6, 8],
        [14, 2],
        [22, 8],
        [14, 14],
      ],
    },
  ],
  color: { default: "#2f4b7c" },
  motifSize: { default: 48, min: 16, max: 256 },
  provenance: { ...provenance, publication: "diamond-band/r1" },
  review: { status: "not-reviewed" },
};

function withProvenance<T>(asset: T, change: Record<string, unknown>): T {
  const copy = structuredClone(asset) as Record<string, unknown>;
  copy.provenance = { ...(copy.provenance as object), ...change };
  return copy as T;
}

function pathOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(KbachKhmerError);
    return (error as KbachKhmerError).path;
  }
  throw new Error("expected an error");
}

describe("catalog-publication provenance", () => {
  it("validates and renders a published icon and border", () => {
    expect(validateIconAsset(icon)).toBe(icon);
    expect(renderIcon(icon).svg).toContain("<svg");
    expect(validateBorderAsset(border)).toBe(border);
    expect(renderBorder(border).backgroundImage).toContain("data:image/svg+xml");
    expect(exportBorderSvg(border, { width: 360 }).tileCount).toBeGreaterThan(0);
  });

  it("must stay not-reviewed: workflow approval is not cultural review", () => {
    const approved = structuredClone(icon) as unknown as Record<string, unknown>;
    approved.review = { status: "approved" };
    expect(pathOf(() => validateIconAsset(approved))).toBe("asset.review.status");
  });

  it.each([
    ["publication", { publication: "Gate/r2" }],
    ["publication", { publication: "gate-icon/2" }],
    ["sourceSha256", { sourceSha256: SHA.toUpperCase() }],
    ["sourceSha256", { sourceSha256: "abc" }],
    ["publishedAt", { publishedAt: "yesterday" }],
    ["publishedAt", { publishedAt: "2026-12-08T04:00:00+07:00" }],
    ["note", { note: " " }],
  ])("rejects an invalid %s", (field, change) => {
    expect(pathOf(() => validateIconAsset(withProvenance(icon, change)))).toBe(
      `asset.provenance.${field}`,
    );
  });

  it("rejects missing and unknown provenance fields", () => {
    const missing = structuredClone(border) as unknown as { provenance: Record<string, unknown> };
    delete missing.provenance.sourceSha256;
    expect(pathOf(() => validateBorderAsset(missing))).toBe("asset.provenance.sourceSha256");
    expect(pathOf(() => validateBorderAsset(withProvenance(border, { importPath: "x" })))).toBe(
      "asset.provenance.importPath",
    );
  });
});
