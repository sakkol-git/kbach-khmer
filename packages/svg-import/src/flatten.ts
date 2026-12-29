/** Closed lines with curves, as points. Used only to check shapes, never as output. */
import type { OutlineSegment } from "kbach-khmer";
import { apply, type Matrix } from "./transform.js";
import type { Point } from "./polygon.js";
import type { Subpath } from "./path.js";

/** One closed line in drawing units; it returns to `start` by itself. */
export interface Loop {
  readonly start: Point;
  readonly segments: readonly OutlineSegment[];
}

/** The library's output precision. */
export const round = (value: number): number => {
  const r = Math.round(value * 1e4) / 1e4;
  return r === 0 ? 0 : r;
};

const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

function endOf(segment: OutlineSegment): Point {
  return segment[0] === "L" ? [segment[1], segment[2]] : [segment[5], segment[6]];
}

/**
 * A subpath in drawing units: transformed, rounded, without steps of no
 * length, and split wherever it passes through one of its own points again.
 * A figure eight that meets in a point, or a hole joined to its outline by a
 * bridge line, becomes separate loops that way; the drawing does not change.
 */
export function toLoops(subpath: Subpath, matrix: Matrix): Loop[] {
  const at = (x: number, y: number): Point => {
    const [tx, ty] = apply(matrix, x, y);
    return [round(tx), round(ty)];
  };
  const loops: Loop[] = [];
  /** `open[i]` is the step that leads away from `nodes[i]`. */
  const nodes: Point[] = [at(subpath.start[0], subpath.start[1])];
  const open: OutlineSegment[] = [];
  const steps = subpath.segments.map((segment): OutlineSegment => {
    if (segment[0] === "L") return ["L", ...at(segment[1], segment[2])];
    return [
      "C",
      ...at(segment[1], segment[2]),
      ...at(segment[3], segment[4]),
      ...at(segment[5], segment[6]),
    ];
  });
  steps.push(["L", ...nodes[0]!]);
  const index = new Map<string, number>([[nodes[0]!.join(), 0]]);
  for (const step of steps) {
    const from = nodes.at(-1)!;
    const end = endOf(step);
    if (step[0] === "L" && same(from, end)) continue;
    open.push(step);
    const seen = index.get(end.join());
    if (seen === undefined) {
      index.set(end.join(), nodes.length);
      nodes.push(end);
      continue;
    }
    const segments = open.splice(seen);
    for (const node of nodes.splice(seen + 1)) index.delete(node.join());
    // The line back to the start is implied.
    if (segments.at(-1)![0] === "L") segments.pop();
    if (segments.length > 1 || segments[0]?.[0] === "C") {
      loops.push({ start: nodes[seen]!, segments });
    }
  }
  return loops;
}

/** The corner points of a loop made of straight lines only, otherwise `null`. */
export function cornersOf(loop: Loop): Point[] | null {
  if (loop.segments.some((segment) => segment[0] === "C")) return null;
  return [loop.start, ...loop.segments.map(endOf)];
}

/** Points along a loop; each curve is followed to within about 1/2000 of its own size. */
export function segmentPoints(loop: Loop): Point[] {
  const points: Point[] = [loop.start];
  for (const segment of loop.segments) {
    const [x0, y0] = points.at(-1)!;
    if (segment[0] === "L") {
      points.push([segment[1], segment[2]]);
      continue;
    }
    const [, x1, y1, x2, y2, x3, y3] = segment;
    const size = Math.max(
      Math.hypot(x1 - x0, y1 - y0),
      Math.hypot(x2 - x1, y2 - y1),
      Math.hypot(x3 - x2, y3 - y2),
    );
    const bend = Math.max(
      Math.hypot(x0 - 2 * x1 + x2, y0 - 2 * y1 + y2),
      Math.hypot(x1 - 2 * x2 + x3, y1 - 2 * y2 + y3),
    );
    const count = size === 0 ? 1 : Math.max(1, Math.ceil(Math.sqrt((0.75 * bend * 2000) / size)));
    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      const u = 1 - t;
      const mix = (a: number, b: number, c: number, d: number) =>
        u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
      points.push([mix(x0, x1, x2, x3), mix(y0, y1, y2, y3)]);
    }
    points.push([x3, y3]);
  }
  return points;
}
