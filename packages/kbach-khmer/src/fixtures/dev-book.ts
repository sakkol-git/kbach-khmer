/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * An open book seen from the front, drawn by the engineering team on a
 * 24-unit grid to exercise the icon renderer, catalog and playground. It has
 * no Khmer name, cultural meaning, source or reuse permission, and has not
 * been reviewed. Its `purpose` is "functional" only to exercise that code
 * path (an icon that would label an action such as "read").
 *
 * Exposed only at `kbach-khmer/fixtures/dev-book`; never exported from the
 * package root.
 */
import type { IconAsset } from "../engine/contract.js";

export const devBook: IconAsset = {
  schemaVersion: 1,
  kind: "icon",
  id: "dev-book",
  revision: "dev-1",
  label: "Development book icon (test fixture, not Khmer artwork)",
  grid: 24,
  shapes: [
    // Left and right pages, separated by a gap at the spine.
    {
      type: "polygon",
      points: [
        [3, 5],
        [11, 7],
        [11, 18.5],
        [3, 16.5],
      ],
    },
    {
      type: "polygon",
      points: [
        [13, 7],
        [21, 5],
        [21, 16.5],
        [13, 18.5],
      ],
    },
    // Cover edge below the pages.
    {
      type: "polygon",
      points: [
        [2, 18],
        [12, 20.5],
        [22, 18],
        [22, 19.75],
        [12, 22.25],
        [2, 19.75],
      ],
    },
  ],
  purpose: "functional",
  color: { default: "#2f4b7c" },
  size: { default: 24, min: 16, max: 256 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Simple book test shape for software verification only. Not Khmer artwork; no cultural name, meaning, source or reuse permission is claimed.",
  },
  review: { status: "not-reviewed" },
};
