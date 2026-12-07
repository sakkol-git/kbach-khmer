/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * Alternating large and small dots between two thin rules, created by the
 * engineering team to exercise the renderer, catalog search and playground.
 * It has no Khmer name, cultural meaning, source or reuse permission, and has
 * not been reviewed.
 *
 * Exposed only at `kbach-khmer/fixtures/dev-dotted-border`; never exported
 * from the package root.
 */
import type { HorizontalBorderAsset } from "../engine/contract.js";

export const devDottedBorder: HorizontalBorderAsset = {
  schemaVersion: 1,
  kind: "horizontal-border",
  id: "dev-dotted-border",
  revision: "dev-1",
  label: "Development dotted border (test fixture, not Khmer artwork)",
  // One repeat unit is 24 × 12 user units (a 2:1 aspect ratio).
  repeatUnit: { width: 24, height: 12 },
  shapes: [
    { type: "rect", x: 0, y: 0, width: 24, height: 1 },
    { type: "rect", x: 0, y: 11, width: 24, height: 1 },
    { type: "circle", cx: 6, cy: 6, r: 3 },
    { type: "circle", cx: 18, cy: 6, r: 1.5 },
  ],
  color: { default: "#3d5a3a" },
  motifSize: { default: 24, min: 12, max: 144 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple dotted test shape for software verification only. Not Khmer artwork; no cultural name, meaning, source or reuse permission is claimed.",
  },
  review: { status: "not-reviewed" },
};
