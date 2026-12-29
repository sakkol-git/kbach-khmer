/** Measurements of shapes. Pure functions on contract data. */
import type { BorderShape, OutlineContour } from "./contract.js";

type Point = readonly [number, number];

/** `[minX, minY, maxX, maxY]` in user units. */
export type ShapeBounds = readonly [number, number, number, number];

/** Smallest and largest value of a cubic Bézier curve on one axis. */
function cubicRange(p0: number, p1: number, p2: number, p3: number): [number, number] {
  let min = Math.min(p0, p3);
  let max = Math.max(p0, p3);
  // The curve stays between its control points, so it can only pass its ends
  // when a control point does.
  if (Math.min(p1, p2) >= min && Math.max(p1, p2) <= max) return [min, max];
  // Turning points: roots of the derivative a·t² + b·t + c.
  const a = p3 - p0 + 3 * (p1 - p2);
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const roots: number[] = [];
  if (a !== 0) {
    const d = b * b - 4 * a * c;
    if (d >= 0) {
      // Avoids cancellation, so a tiny `a` stays accurate.
      const q = -(b + (b < 0 ? -Math.sqrt(d) : Math.sqrt(d))) / 2;
      roots.push(q / a);
      if (q !== 0) roots.push(c / q);
    }
  } else if (b !== 0) {
    roots.push(-c / b);
  }
  for (const t of roots) {
    if (!(t > 0 && t < 1)) continue;
    const u = 1 - t;
    const value = u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return [min, max];
}

function contourBounds(contour: OutlineContour): ShapeBounds {
  let [x, y] = contour.start;
  let [minX, minY, maxX, maxY] = [x, y, x, y];
  for (const segment of contour.segments) {
    const end = segmentEnd(segment);
    const [xs, ys] =
      segment[0] === "L"
        ? [
            [Math.min(x, end[0]), Math.max(x, end[0])],
            [Math.min(y, end[1]), Math.max(y, end[1])],
          ]
        : [
            cubicRange(x, segment[1], segment[3], segment[5]),
            cubicRange(y, segment[2], segment[4], segment[6]),
          ];
    minX = Math.min(minX, xs[0]!);
    maxX = Math.max(maxX, xs[1]!);
    minY = Math.min(minY, ys[0]!);
    maxY = Math.max(maxY, ys[1]!);
    [x, y] = end;
  }
  return [minX, minY, maxX, maxY];
}

/** Where a segment ends. */
export function segmentEnd(segment: OutlineContour["segments"][number]): Point {
  return segment[0] === "L" ? [segment[1], segment[2]] : [segment[5], segment[6]];
}

function join(all: readonly ShapeBounds[]): ShapeBounds {
  return all.reduce((a, b) => [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.max(a[2], b[2]),
    Math.max(a[3], b[3]),
  ]);
}

/**
 * The exact area a valid shape spans, as `[minX, minY, maxX, maxY]` in user
 * units. For curves this is where the line really goes, not where its control
 * points are.
 */
export function shapeBounds(shape: BorderShape): ShapeBounds {
  switch (shape.type) {
    case "rect":
      return [shape.x, shape.y, shape.x + shape.width, shape.y + shape.height];
    case "circle":
      return [shape.cx - shape.r, shape.cy - shape.r, shape.cx + shape.r, shape.cy + shape.r];
    case "polygon":
      return join(shape.points.map(([x, y]) => [x, y, x, y] as const));
    case "outline":
      return join(shape.contours.map(contourBounds));
  }
}

const cross = (a: Point, b: Point): number => a[0] * b[1] - b[0] * a[1];

/**
 * Twice the signed area of a polygon. Positive means clockwise on screen
 * (SVG's y axis points down).
 */
export function polygonArea2(points: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    sum += cross(points[i]!, points[(i + 1) % points.length]!);
  }
  return sum;
}

/** Twice the exact signed area inside a contour (Green's theorem on each curve). */
export function contourArea2(contour: OutlineContour): number {
  let sum = 0;
  let from: Point = contour.start;
  for (const segment of contour.segments) {
    const to = segmentEnd(segment);
    if (segment[0] === "L") {
      sum += cross(from, to);
    } else {
      const a: Point = [segment[1], segment[2]];
      const b: Point = [segment[3], segment[4]];
      sum +=
        (6 * cross(from, a) +
          3 * cross(from, b) +
          cross(from, to) +
          3 * cross(a, b) +
          3 * cross(a, to) +
          6 * cross(b, to)) /
        10;
    }
    from = to;
  }
  return sum + cross(from, contour.start);
}

/** The same closed line, drawn the other way round. */
export function reverseContour(contour: OutlineContour): OutlineContour {
  const nodes: Point[] = [contour.start, ...contour.segments.map(segmentEnd)];
  const segments = contour.segments
    .map((segment, i): OutlineContour["segments"][number] => {
      const [x, y] = nodes[i]!;
      return segment[0] === "L"
        ? ["L", x, y]
        : ["C", segment[3], segment[4], segment[1], segment[2], x, y];
    })
    .reverse();
  return { start: nodes.at(-1)!, segments, hole: contour.hole };
}
