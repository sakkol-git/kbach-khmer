/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * An open oval above a wavy band, created by the engineering team to exercise
 * curves, a cut-out and a curve that crosses the seam between tiles. It has no
 * Khmer name, cultural meaning, source or reuse permission, and has not been
 * reviewed.
 *
 * Exposed only at `kbach-khmer/fixtures/dev-curved-border`; never exported
 * from the package root.
 */
import type { HorizontalBorderAsset } from "../engine/contract.js";

export const devCurvedBorder: HorizontalBorderAsset = {
  schemaVersion: 1,
  kind: "horizontal-border",
  id: "dev-curved-border",
  revision: "dev-1",
  label: "Development curved border (test fixture, not Khmer artwork)",
  // One repeat unit is 48 × 16 user units (a 3:1 aspect ratio).
  repeatUnit: { width: 48, height: 16 },
  shapes: [
    {
      type: "outline",
      contours: [
        {
          start: [12, 6],
          segments: [
            ["C", 16, 0, 32, 0, 36, 6],
            ["C", 32, 12, 16, 12, 12, 6],
          ],
          hole: false,
        },
        {
          start: [17, 6],
          segments: [
            ["C", 20, 3, 28, 3, 31, 6],
            ["C", 28, 9, 20, 9, 17, 6],
          ],
          hole: true,
        },
      ],
    },
    { type: "circle", cx: 5, cy: 6, r: 2 },
    { type: "circle", cx: 43, cy: 6, r: 2 },
    // The wave leaves the right edge at the height and slope it enters the left
    // one, so neighbouring tiles join in one smooth line.
    {
      type: "outline",
      contours: [
        {
          start: [0, 13],
          segments: [
            ["C", 8, 10.5, 16, 15.5, 24, 13],
            ["C", 32, 10.5, 40, 15.5, 48, 13],
            ["L", 48, 16],
            ["L", 0, 16],
          ],
          hole: false,
        },
      ],
    },
  ],
  color: { default: "#326453" },
  motifSize: { default: 48, min: 12, max: 192 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple curved test shape for software verification only. Not Khmer artwork; no cultural name, meaning, source or reuse permission is claimed.",
  },
  review: { status: "not-reviewed" },
};
