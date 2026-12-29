/**
 * Turns the closed lines of one SVG shape into library contours, each marked
 * as solid or as a hole, and proves that the result fills the same area.
 *
 * SVG decides what is inside from how lines wind around a point (`nonzero` or
 * `evenodd`). The library stores the answer instead: solid or hole. Both are
 * read off along horizontal lines through the shape. Anything that cannot be
 * expressed that way is refused, never approximated.
 */
import { segmentPoints, type Loop } from "./flatten.js";
import { TECHNICAL_LIMITS, shapeBounds, type OutlineContour } from "kbach-khmer";

export type FillRule = "nonzero" | "evenodd";

export type ContourResult =
  | {
      readonly ok: true;
      readonly contours: OutlineContour[];
      /** Loops without area, or inside an area that is filled anyway. */
      readonly skipped: number;
    }
  | {
      readonly ok: false;
      /** One line crosses itself, or two parts of the shape cross each other. */
      readonly reason: "self" | "parts";
    };

/** Gaps this small come from rounding in the arithmetic, not from the drawing. */
const NO_WIDTH = 1e-9;

interface Edges {
  readonly points: readonly (readonly [number, number])[];
  readonly minY: number;
  readonly maxY: number;
  /** 1 when the loop runs clockwise on screen, -1 when it runs the other way. */
  readonly turn: 1 | -1;
}

interface Crossing {
  readonly x: number;
  readonly loop: number;
  readonly direction: 1 | -1;
}

export function resolveContours(loops: readonly Loop[], rule: FillRule): ContourResult {
  const edges = loops.map(toEdges);
  // Enough lines to find features of a small loop beside a large one, with a
  // bounded total for drawings made of very many loops.
  const lineCount = Math.max(12, Math.min(64, Math.floor(4096 / Math.max(1, loops.length))));
  const filled = (winding: readonly number[]): boolean => {
    const total = winding.reduce((a, b) => a + b, 0);
    return rule === "nonzero" ? total !== 0 : total % 2 !== 0;
  };

  /** Calls `visit` for each gap between neighbouring crossings of one line. */
  const scan = (
    y: number,
    visit: (crossing: Crossing, winding: readonly number[], width: number) => void,
  ) => {
    const crossings = crossingsAt(edges, y);
    const winding = edges.map(() => 0);
    crossings.forEach((crossing, i) => {
      winding[crossing.loop]! += crossing.direction;
      visit(crossing, winding, (crossings[i + 1]?.x ?? Infinity) - crossing.x);
    });
  };
  const linesThrough = (loop: Edges): number[] =>
    // Off-centre, so that lines miss the round coordinates people draw on.
    Array.from(
      { length: lineCount },
      (_, i) => loop.minY + ((i + 0.4837) / lineCount) * (loop.maxY - loop.minY),
    );

  // 1. Where a loop separates filled from empty, is the filled side inside it?
  const kinds = edges.map((loop, index): "solid" | "hole" | "none" => {
    let solid = 0;
    let hole = 0;
    let widest = 0;
    for (const y of linesThrough(loop)) {
      let before = false;
      let ownBefore = 0;
      let gapBefore = Infinity;
      scan(y, (crossing, winding, width) => {
        const after = filled(winding);
        const own = winding[index]!;
        if (own !== 0) widest = Math.max(widest, width);
        if (crossing.loop === index && before !== after && (own === 0) !== (ownBefore === 0)) {
          // Where two loops share an edge the order of their crossings is
          // arbitrary, so such a line only counts when no other line helps.
          const clear = gapBefore > NO_WIDTH && width > NO_WIDTH;
          if ((own !== 0) === after) solid += clear ? 1000 : 1;
          else hole += clear ? 1000 : 1;
        }
        before = after;
        ownBefore = own;
        gapBefore = width;
      });
    }
    if (widest <= NO_WIDTH || (solid === 0 && hole === 0)) return "none";
    return solid >= hole ? "solid" : "hole";
  });

  // 2. Compare what the library will fill with what the file fills.
  const tolerance = 2e-4 * Math.max(...edges.map((e) => e.maxY - e.minY), 1e-9);
  for (const loop of edges) {
    let inARow = 0;
    for (const y of linesThrough(loop)) {
      let wrong: "self" | "parts" | null = null;
      scan(y, (_, winding, width) => {
        // After the last crossing the line has left the shape.
        if (width <= tolerance || width === Infinity || wrong) return;
        let result = 0;
        let selfCrossing = false;
        winding.forEach((own, i) => {
          if (kinds[i] === "none") return;
          const inside = own * edges[i]!.turn;
          // Part of the loop runs the other way round, or lies in itself.
          if (inside < 0 || (inside > 1 && rule === "evenodd")) selfCrossing = true;
          result += kinds[i] === "hole" ? -inside : inside;
        });
        if (selfCrossing) wrong = "self";
        else if (result < 0 || result > 0 !== filled(winding)) wrong = "parts";
      });
      // Curves that only touch can differ on a single line through the contact.
      inARow = wrong ? inARow + 1 : 0;
      if (wrong && inARow > 1) return { ok: false, reason: wrong };
    }
  }

  const contours = loops.flatMap((loop, i): OutlineContour[] =>
    kinds[i] === "none"
      ? []
      : [{ start: loop.start, segments: loop.segments, hole: kinds[i] === "hole" }],
  );
  // The library only takes a hole that lies in one solid contour, not one that
  // spans several parts which merely touch.
  const boxes = contours.map((contour) => ({
    hole: contour.hole,
    box: shapeBounds({ type: "outline", contours: [contour] }),
  }));
  const t = TECHNICAL_LIMITS.outlineEdgeTolerance;
  for (const { hole, box } of boxes) {
    const inOneSolid = boxes.some(
      (solid) =>
        !solid.hole &&
        box[0] >= solid.box[0] - t &&
        box[1] >= solid.box[1] - t &&
        box[2] <= solid.box[2] + t &&
        box[3] <= solid.box[3] + t,
    );
    if (hole && !inOneSolid) return { ok: false, reason: "parts" };
  }
  return { ok: true, contours, skipped: loops.length - contours.length };
}

function toEdges(loop: Loop): Edges {
  const points = segmentPoints(loop);
  let area = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]!;
    area += x * ny - nx * y;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  });
  return { points, minY, maxY, turn: area < 0 ? -1 : 1 };
}

function crossingsAt(edges: readonly Edges[], y: number): Crossing[] {
  const out: Crossing[] = [];
  edges.forEach(({ points, minY, maxY }, loop) => {
    if (y < minY || y > maxY) return;
    for (let i = 0; i < points.length; i += 1) {
      const [x1, y1] = points[i]!;
      const [x2, y2] = points[(i + 1) % points.length]!;
      if (y1 > y === y2 > y) continue;
      out.push({
        x: x1 + ((y - y1) * (x2 - x1)) / (y2 - y1),
        loop,
        // Upwards on the left side is clockwise on screen, where y points down.
        direction: y2 < y1 ? 1 : -1,
      });
    }
  });
  return out.sort((a, b) => a.x - b.x);
}
