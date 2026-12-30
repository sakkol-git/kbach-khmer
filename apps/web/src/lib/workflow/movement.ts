/** Setting how the parts of a loader move, before the movement is written into its file. */
import {
  isHexColor,
  shapeBounds,
  type BorderShape,
  type LoaderAsset,
  type LoaderMotion,
} from "kbach-khmer";
import { draftLoader, type Movement } from "kbach-khmer-svg-import";
import type { Artwork } from "./model";

export type MotionType = LoaderMotion["type"];

/** From the most to the least usual. */
export const MOTION_TYPES: readonly MotionType[] = [
  "trail",
  "fade",
  "grow",
  "turn",
  "swing",
  "shift",
  "run",
];

/** A number a designer can set, with its range. */
export interface MotionField {
  readonly key: "turns" | "distance" | "from" | "to" | "x" | "y" | "phase" | "times" | "cx" | "cy";
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

type Area = LoaderAsset["area"];

/** The numbers of a movement, as the library allows them. */
export function motionFields(type: MotionType, { width, height }: Area): readonly MotionField[] {
  const center: MotionField[] = [
    { key: "cx", min: 0, max: width, step: 1 },
    { key: "cy", min: 0, max: height, step: 1 },
  ];
  const timing: MotionField[] = [
    { key: "phase", min: 0, max: 1, step: 0.05 },
    { key: "times", min: 1, max: 12, step: 1 },
  ];
  const share: MotionField = { key: "from", min: 0, max: 1, step: 0.05 };
  const angle = { min: -360, max: 360, step: 1 };
  switch (type) {
    case "turn":
      return [{ key: "turns", min: -12, max: 12, step: 1 }, ...center];
    case "run":
      return [
        { key: "distance", min: width / 64, max: width, step: 1 },
        { key: "times", min: 1, max: 12, step: 1 },
      ];
    case "swing":
      return [{ key: "from", ...angle }, { key: "to", ...angle }, ...center, ...timing];
    case "grow":
      return [share, ...center, ...timing];
    case "shift":
      return [
        { key: "x", min: -width, max: width, step: 1 },
        { key: "y", min: -height, max: height, step: 1 },
        ...timing,
      ];
    default:
      return [share, ...timing];
  }
}

export function fieldValue(motion: LoaderMotion, key: MotionField["key"]): number {
  if ("center" in motion && (key === "cx" || key === "cy")) {
    return motion.center[key === "cx" ? 0 : 1];
  }
  return (motion as unknown as Record<string, number>)[key] ?? 0;
}

export function withField(
  motion: LoaderMotion,
  key: MotionField["key"],
  value: number,
): LoaderMotion {
  if ("center" in motion && (key === "cx" || key === "cy")) {
    const [x, y] = motion.center;
    return { ...motion, center: key === "cx" ? [value, y] : [x, value] };
  }
  return { ...motion, [key]: value } as LoaderMotion;
}

/** The middle of the area some shapes span together. */
export function middle(shapes: readonly BorderShape[]): readonly [number, number] {
  const bounds = shapes.map(shapeBounds);
  const between = (low: number[], high: number[]) =>
    Number(((Math.min(...low) + Math.max(...high)) / 2).toFixed(2));
  return [
    between(
      bounds.map(([minX]) => minX),
      bounds.map(([, , maxX]) => maxX),
    ),
    between(
      bounds.map(([, minY]) => minY),
      bounds.map(([, , , maxY]) => maxY),
    ),
  ];
}

/** A movement with useful numbers for a part whose middle is `center`. */
export function newMotion(
  type: MotionType,
  center: readonly [number, number],
  { width, height }: Area,
): LoaderMotion {
  const timing = { phase: 0, times: 1 };
  switch (type) {
    case "turn":
      return { type, center, turns: 1 };
    case "run":
      return { type, direction: "right", distance: width, times: 1 };
    case "swing":
      return { type, center, from: -15, to: 15, ...timing };
    case "grow":
      return { type, center, from: 0.6, ...timing };
    case "shift":
      return { type, x: 0, y: -Number((height / 10).toFixed(2)), ...timing };
    case "fade":
      return { type, from: 0.3, ...timing };
    case "trail":
      return { type, from: 0.2, ...timing };
  }
}

/** The shapes of each part, in the order of `movement.parts`. */
export function partShapes({ drawing, movement }: LoaderArtwork): (readonly BorderShape[])[] {
  let next = 0;
  return movement.parts.map(({ shapes }) => drawing.shapes.slice(next, (next += shapes)));
}

export type LoaderArtwork = Artwork & { readonly movement: Movement };

export function isLoaderArtwork(artwork: Artwork): artwork is LoaderArtwork {
  return artwork.kind === "loader" && artwork.movement !== undefined;
}

/** A submission's loader, ready to be shown moving. */
export function loaderOf(artwork: LoaderArtwork, color: string): LoaderAsset {
  return draftLoader(artwork, isHexColor(color) ? color.toLowerCase() : "#000000");
}

/** The same loader with other settings, or `null` when the library refuses them. */
export function tryLoader(artwork: LoaderArtwork, color: string): LoaderAsset | null {
  if (artwork.movement.parts.every(({ motions }) => motions.length === 0)) return null;
  try {
    return loaderOf(artwork, color);
  } catch {
    return null;
  }
}
