/**
 * Small exact-enough polygon tests used to decide whether a conversion is
 * lossless. They work on the converted coordinates, in document order.
 */
export type Point = readonly [number, number];

/** Twice the signed area. Zero for a degenerate polygon. */
export function area2(points: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x1, y1] = points[i]!;
    const [x2, y2] = points[(i + 1) % points.length]!;
    sum += x1 * y2 - x2 * y1;
  }
  return sum;
}

function orient(a: Point, b: Point, c: Point): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

/** True when the two segments cross at a single point inside both. */
function properlyCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function edges(points: readonly Point[]): [Point, Point][] {
  return points.map((p, i) => [p, points[(i + 1) % points.length]!]);
}

/** True when two edges that are not neighbours cross (a figure-eight, a bow tie). */
export function selfIntersects(points: readonly Point[]): boolean {
  const list = edges(points);
  const n = list.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      const [a, b] = list[i]!;
      const [c, d] = list[j]!;
      if (properlyCross(a, b, c, d)) return true;
    }
  }
  return false;
}

function onSegment(p: Point, a: Point, b: Point): boolean {
  if (Math.abs(orient(a, b, p)) > 1e-12 * Math.max(1, Math.abs(a[0]) + Math.abs(b[0]))) {
    return false;
  }
  return (
    Math.min(a[0], b[0]) <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) &&
    Math.min(a[1], b[1]) <= p[1] &&
    p[1] <= Math.max(a[1], b[1])
  );
}

/** Strictly inside (points on the outline count as outside). */
export function strictlyInside(p: Point, points: readonly Point[]): boolean {
  let inside = false;
  for (const [a, b] of edges(points)) {
    if (onSegment(p, a, b)) return false;
    if (a[1] > p[1] !== b[1] > p[1]) {
      const x = a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]);
      if (p[0] < x) inside = !inside;
    }
  }
  return inside;
}

/** A point strictly inside a simple polygon with area, found with a scanline. */
export function interiorPoint(points: readonly Point[]): Point | null {
  const ys = [...new Set(points.map((p) => p[1]))].sort((a, b) => a - b);
  for (let k = 0; k + 1 < ys.length; k += 1) {
    const y = (ys[k]! + ys[k + 1]!) / 2;
    const xs: number[] = [];
    for (const [a, b] of edges(points)) {
      if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (xs[i + 1]! - xs[i]! > 0) return [(xs[i]! + xs[i + 1]!) / 2, y];
    }
  }
  return null;
}

/**
 * True when two simple polygons share any area: their outlines cross, or one
 * lies (partly) inside the other. Touching along an edge or at a corner is
 * not overlap.
 */
export function overlaps(a: readonly Point[], b: readonly Point[]): boolean {
  for (const [p, q] of edges(a)) {
    for (const [r, s] of edges(b)) {
      if (properlyCross(p, q, r, s)) return true;
    }
  }
  if (a.some((p) => strictlyInside(p, b)) || b.some((p) => strictlyInside(p, a))) return true;
  const ia = interiorPoint(a);
  const ib = interiorPoint(b);
  return (ia !== null && strictlyInside(ia, b)) || (ib !== null && strictlyInside(ib, a));
}
