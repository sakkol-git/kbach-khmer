/**
 * DEVELOPMENT FIXTURE — NOT KHMER ARTWORK.
 *
 * Plain bars and a dot on a 40 × 20 area that use every kind of motion, drawn
 * by the engineering team to exercise the loader renderer.
 *
 * Test data only: it is not part of the package.
 */
import type { LoaderAsset } from "../../src/engine/contract.js";

export const devLoader: LoaderAsset = {
  schemaVersion: 1,
  kind: "loader",
  id: "dev-loader",
  revision: "dev-1",
  label: "Development loader (test fixture, not Khmer artwork)",
  area: { width: 40, height: 20 },
  parts: [
    {
      shapes: [{ type: "rect", x: 2, y: 2, width: 4, height: 8 }],
      step: true,
      motions: [
        { type: "fade", from: 0.25, phase: 0, times: 1 },
        { type: "shift", x: 0, y: -2, phase: 0.5, times: 2 },
      ],
    },
    {
      shapes: [{ type: "rect", x: 12, y: 2, width: 4, height: 8 }],
      step: true,
      motions: [{ type: "trail", from: 0, phase: 0.25, times: 1 }],
    },
    {
      shapes: [{ type: "circle", cx: 30, cy: 6, r: 3 }],
      step: false,
      motions: [
        { type: "grow", center: [30, 6], from: 0.5, phase: 0, times: 1 },
        { type: "swing", center: [30, 6], from: -10, to: 20, phase: 0, times: 1 },
        { type: "turn", center: [30, 6], turns: -2 },
      ],
    },
    {
      shapes: [{ type: "rect", x: 0, y: 15, width: 6, height: 2 }],
      step: false,
      motions: [{ type: "run", direction: "left", distance: 16, times: 4 }],
    },
  ],
  duration: { default: 2000, min: 1000, max: 8000 },
  color: { default: "#8b5e34" },
  size: { default: 80, min: 16, max: 400 },
  provenance: {
    kind: "development-fixture",
    author: "Kbach Khmer engineering (generated test geometry)",
    note: "Bars and a dot for software verification only. Not Khmer artwork; no cultural name, meaning or source is claimed.",
  },
  review: { status: "not-reviewed" },
};
