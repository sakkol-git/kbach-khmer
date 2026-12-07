/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * A framed square with four cells suggesting a plain weave, drawn by the
 * engineering team on a 24-unit grid to exercise the icon renderer, catalog
 * and playground. It has no Khmer name, cultural meaning, source or reuse
 * permission, and has not been reviewed. Its `purpose` is "decorative" to
 * exercise that code path: it labels no action.
 *
 * Exposed only at `kbach-khmer/fixtures/dev-woven-tile`; never exported from
 * the package root.
 */
import type { IconAsset } from "../engine/contract.js";

export const devWovenTile: IconAsset = {
  schemaVersion: 1,
  kind: "icon",
  id: "dev-woven-tile",
  revision: "dev-1",
  label: "Development woven tile icon (test fixture, not Khmer artwork)",
  grid: 24,
  shapes: [
    // Frame.
    { type: "rect", x: 3, y: 3, width: 18, height: 2 },
    { type: "rect", x: 3, y: 19, width: 18, height: 2 },
    { type: "rect", x: 3, y: 5, width: 2, height: 14 },
    { type: "rect", x: 19, y: 5, width: 2, height: 14 },
    // Two solid cells on one diagonal.
    { type: "rect", x: 7, y: 7, width: 4, height: 4 },
    { type: "rect", x: 13, y: 13, width: 4, height: 4 },
    // Horizontal strands in the top-right cell.
    { type: "rect", x: 13, y: 7, width: 4, height: 1.5 },
    { type: "rect", x: 13, y: 9.5, width: 4, height: 1.5 },
    // Vertical strands in the bottom-left cell.
    { type: "rect", x: 7, y: 13, width: 1.5, height: 4 },
    { type: "rect", x: 9.5, y: 13, width: 1.5, height: 4 },
  ],
  purpose: "decorative",
  color: { default: "#3d5a3a" },
  size: { default: 24, min: 16, max: 256 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple woven-square test shape for software verification only. Not Khmer artwork; no cultural name, meaning, source or reuse permission is claimed.",
  },
  review: { status: "not-reviewed" },
};
