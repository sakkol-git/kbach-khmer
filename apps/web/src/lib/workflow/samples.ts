/**
 * Sample geometry for the demonstration, so a teammate can try the workflow
 * without an SVG file. Plain geometric shapes drawn for testing on
 * the 24-unit grid; they carry no Khmer name, meaning or source.
 */
import type { IconShape } from "kbach-khmer";
import type { Artwork } from "./model";

export interface GeometrySample {
  readonly id: string;
  readonly label: string;
  readonly shapes: readonly IconShape[];
}

export const GEOMETRY_SAMPLES: readonly GeometrySample[] = [
  {
    id: "framed-diamond",
    label: "Framed diamond",
    shapes: [
      { type: "rect", x: 3, y: 3, width: 18, height: 2 },
      { type: "rect", x: 3, y: 19, width: 18, height: 2 },
      { type: "rect", x: 3, y: 5, width: 2, height: 14 },
      { type: "rect", x: 19, y: 5, width: 2, height: 14 },
      {
        type: "polygon",
        points: [
          [12, 7],
          [17, 12],
          [12, 17],
          [7, 12],
        ],
      },
    ],
  },
  {
    id: "rising-steps",
    label: "Rising steps",
    shapes: [
      { type: "rect", x: 3, y: 16, width: 6, height: 5 },
      { type: "rect", x: 9, y: 10, width: 6, height: 11 },
      { type: "rect", x: 15, y: 4, width: 6, height: 17 },
    ],
  },
  {
    id: "three-dots",
    label: "Three dots on a line",
    shapes: [
      { type: "circle", cx: 6, cy: 10, r: 2.25 },
      { type: "circle", cx: 12, cy: 10, r: 2.25 },
      { type: "circle", cx: 18, cy: 10, r: 2.25 },
      { type: "rect", x: 3, y: 16, width: 18, height: 2 },
    ],
  },
];

/** The sample as demonstration artwork on its 24-unit grid. */
export function sampleArtwork(sample: GeometrySample): Artwork {
  return {
    kind: "icon",
    drawing: { width: 24, height: 24, shapes: sample.shapes },
    origin: { type: "demo-sample", sampleId: sample.id },
  };
}
