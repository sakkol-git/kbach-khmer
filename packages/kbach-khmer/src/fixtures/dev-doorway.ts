/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * A stepped doorway outline on a threshold line, drawn by the engineering team
 * on a 24-unit grid to exercise the icon renderer, catalog and playground. It
 * has no Khmer name, cultural meaning, source or reuse permission, and has not
 * been reviewed. Its `purpose` is "functional" only to exercise that code
 * path (an icon that would label an action such as "open").
 *
 * Exposed only at `kbach-khmer/fixtures/dev-doorway`; never exported from the
 * package root. See document 13 for how reviewed artwork replaces it.
 */
import type { IconAsset } from "../engine/contract.js";

export const devDoorway: IconAsset = {
  schemaVersion: 1,
  kind: "icon",
  id: "dev-doorway",
  revision: "dev-1",
  label: "Development doorway icon (test fixture, not Khmer artwork)",
  grid: 24,
  shapes: [
    {
      type: "polygon",
      // Outer stepped outline, then the pointed opening, as one closed shape.
      points: [
        [4, 21],
        [4, 10],
        [6, 10],
        [6, 7],
        [9, 7],
        [9, 4],
        [15, 4],
        [15, 7],
        [18, 7],
        [18, 10],
        [20, 10],
        [20, 21],
        [15, 21],
        [15, 14],
        [12, 11],
        [9, 14],
        [9, 21],
      ],
    },
    { type: "rect", x: 2, y: 21, width: 20, height: 1.5 },
  ],
  purpose: "functional",
  color: { default: "#8b5e34" },
  size: { default: 24, min: 16, max: 256 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple doorway test shape for software verification only. Not Khmer artwork; no cultural name, meaning, source or reuse permission is claimed.",
  },
  review: { status: "not-reviewed" },
};
