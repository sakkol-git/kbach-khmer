/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * Plain geometric shapes (bars, diamonds and dots) created by the engineering
 * team to exercise the renderer, tests and examples. It has no Khmer name,
 * cultural meaning, source or reuse permission, has not been reviewed, and is
 * not part of any approved collection. Approved release assets will be
 * generated into `src/assets/` from reviewed catalog snapshots instead.
 *
 * Exposed only at the `kbach-khmer/fixtures/dev-geometric-border` subpath for
 * local package verification. It is never exported from the package root.
 */
import type { HorizontalBorderAsset } from "../engine/contract.js";

export const devGeometricBorder: HorizontalBorderAsset = {
  schemaVersion: 1,
  kind: "horizontal-border",
  id: "dev-geometric-border",
  revision: "dev-1",
  label: "Development geometric border (test fixture, not Khmer artwork)",
  // One repeat unit is 48 × 16 user units (a 3:1 aspect ratio).
  repeatUnit: { width: 48, height: 16 },
  shapes: [
    // Top and bottom rules run edge to edge, so any seam between tiles shows.
    { type: "rect", x: 0, y: 0, width: 48, height: 1.5 },
    { type: "rect", x: 0, y: 14.5, width: 48, height: 1.5 },
    // Centre diamond.
    {
      type: "polygon",
      points: [
        [24, 3],
        [30, 8],
        [24, 13],
        [18, 8],
      ],
    },
    // Half-diamonds on the left and right edges join into a whole diamond
    // across each tile boundary, which makes misaligned repeats easy to see.
    {
      type: "polygon",
      points: [
        [0, 3],
        [6, 8],
        [0, 13],
      ],
    },
    {
      type: "polygon",
      points: [
        [48, 3],
        [48, 13],
        [42, 8],
      ],
    },
    // Small dots between the diamonds.
    { type: "circle", cx: 12, cy: 8, r: 1.5 },
    { type: "circle", cx: 36, cy: 8, r: 1.5 },
  ],
  color: { default: "#8b5e34" },
  motifSize: { default: 48, min: 12, max: 192 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple geometric test shapes for software verification only. Not Khmer artwork; no cultural name, meaning, source or reuse permission is claimed.",
  },
  review: { status: "not-reviewed" },
};
