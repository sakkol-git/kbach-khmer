/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * A stepped silhouette on a baseline, created by the engineering team to
 * exercise the renderer, catalog search and playground. It has no Khmer name,
 * cultural meaning, source or reuse permission, and has not been reviewed.
 *
 * Exposed only at `kbach-khmer/fixtures/dev-stepped-border`; never exported
 * from the package root.
 */
import type { HorizontalBorderAsset } from "../engine/contract.js";

export const devSteppedBorder: HorizontalBorderAsset = {
  schemaVersion: 1,
  kind: "horizontal-border",
  id: "dev-stepped-border",
  revision: "dev-1",
  label: "Development stepped border (test fixture, not Khmer artwork)",
  // One repeat unit is 32 × 16 user units (a 2:1 aspect ratio).
  repeatUnit: { width: 32, height: 16 },
  shapes: [
    // Baseline runs edge to edge so seams between tiles are visible.
    { type: "rect", x: 0, y: 14, width: 32, height: 2 },
    // Symmetric steps rising to the centre and back down to both edges.
    {
      type: "polygon",
      points: [
        [0, 14],
        [0, 11],
        [6, 11],
        [6, 8],
        [12, 8],
        [12, 5],
        [20, 5],
        [20, 8],
        [26, 8],
        [26, 11],
        [32, 11],
        [32, 14],
      ],
    },
    { type: "rect", x: 14, y: 1, width: 4, height: 2 },
  ],
  color: { default: "#2f4b7c" },
  motifSize: { default: 32, min: 12, max: 160 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple stepped test shape for software verification only. Not Khmer artwork; no cultural name, meaning, source or reuse permission is claimed.",
  },
  review: { status: "not-reviewed" },
};
