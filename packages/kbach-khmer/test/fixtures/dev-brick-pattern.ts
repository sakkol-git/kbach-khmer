/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * Bricks in two shifted rows, created by the engineering team to exercise the
 * pattern renderer. The unit is not square, and one brick is cut by the left
 * and right edges. It has no Khmer name, cultural meaning or source, and has
 * not been reviewed.
 *
 * Test data only: it is not part of the package.
 */
import type { RepeatingPatternAsset } from "../../src/engine/contract.js";

export const devBrickPattern: RepeatingPatternAsset = {
  schemaVersion: 1,
  kind: "repeating-pattern",
  id: "dev-brick-pattern",
  revision: "dev-1",
  label: "Development brick pattern (test fixture, not Khmer artwork)",
  repeatUnit: { width: 40, height: 20 },
  shapes: [
    { type: "rect", x: 1, y: 1, width: 38, height: 8 },
    { type: "rect", x: 0, y: 11, width: 19, height: 8 },
    { type: "rect", x: 21, y: 11, width: 19, height: 8 },
    { type: "circle", cx: 20, cy: 5, r: 2 },
  ],
  color: { default: "#7C3F2F" },
  motifSize: { default: 40, min: 4, max: 200 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple brick test shape for software verification only. Not Khmer artwork; no cultural name, meaning or source is claimed.",
  },
  review: { status: "not-reviewed" },
};
