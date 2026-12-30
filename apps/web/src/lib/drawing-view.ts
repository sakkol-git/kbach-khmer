/**
 * How an asset is drawn: the outline, points and curve handles read from its
 * own geometry, as SVG path data in user units. Nothing here is guessed or
 * added, and it says nothing about traditional drawing methods.
 */
import type { BorderShape, Drawing } from "kbach-khmer";

/** How a drawing is repeated: not at all, along a line, or over an area. */
export type Repeat = "once" | "row" | "area";

/** The neighbors of a repeat unit, as steps sideways and downwards. */
export function neighborsOf(repeat: Repeat): readonly (readonly [x: number, y: number])[] {
  if (repeat === "once") return [];
  const steps = [-1, 0, 1];
  return steps
    .flatMap((y) => steps.map((x) => [x, y] as const))
    .filter(([x, y]) => (x !== 0 || y !== 0) && (y === 0 || repeat === "area"));
}

export interface DrawingParts {
  /** Every shape's edge. */
  readonly outline: string;
  /** Zero-length lines at every point, to be drawn as dots of a fixed size. */
  readonly points: string;
  /** Lines from curve ends to their control points. */
  readonly handles: string;
  /** Zero-length lines at every control point. */
  readonly controls: string;
  readonly counts: {
    readonly shapes: number;
    readonly points: number;
    readonly handles: number;
  };
}

type Point = readonly [number, number];

export function drawingParts(shapes: readonly BorderShape[]): DrawingParts {
  let outline = "";
  let handles = "";
  const points: Point[] = [];
  const controls: Point[] = [];
  const addCorners = (corners: readonly Point[]) => {
    points.push(...corners);
    outline += `M${corners.map((p) => p.join(" ")).join("L")}Z`;
  };
  const addHandle = (from: Point, to: Point) => {
    // A handle of no length is a corner without a handle.
    if (from[0] === to[0] && from[1] === to[1]) return;
    handles += `M${from.join(" ")}L${to.join(" ")}`;
    controls.push(to);
  };

  for (const shape of shapes) {
    switch (shape.type) {
      case "rect": {
        const { x, y, width, height } = shape;
        addCorners([
          [x, y],
          [x + width, y],
          [x + width, y + height],
          [x, y + height],
        ]);
        break;
      }
      case "polygon":
        addCorners(shape.points);
        break;
      case "circle": {
        // A circle is stored as a center and a radius, so it has one point.
        const { cx, cy, r } = shape;
        points.push([cx, cy]);
        outline += `M${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}Z`;
        break;
      }
      case "outline":
        for (const { start, segments } of shape.contours) {
          points.push(start);
          outline += `M${start.join(" ")}`;
          let from: Point = start;
          for (const segment of segments) {
            const end: Point =
              segment[0] === "L" ? [segment[1], segment[2]] : [segment[5], segment[6]];
            if (segment[0] === "C") {
              addHandle(from, [segment[1], segment[2]]);
              addHandle(end, [segment[3], segment[4]]);
            }
            outline += segment[0] + segment.slice(1).join(" ");
            if (end[0] !== start[0] || end[1] !== start[1]) points.push(end);
            from = end;
          }
          outline += "Z";
        }
        break;
    }
  }

  // Not `h0`: Safari then ignores `non-scaling-stroke` and draws the dots far too large.
  const dots = (list: readonly Point[]) => list.map(([x, y]) => `M${x} ${y}h.001`).join("");
  return {
    outline,
    handles,
    points: dots(points),
    controls: dots(controls),
    counts: { shapes: shapes.length, points: points.length, handles: controls.length },
  };
}

/** Beyond this the markers cover the artwork they explain. */
export const MAX_MARKERS = 800;

/** The least room each marker needs, in square pixels, or the dots run together. */
const MARKER_ROOM = 80;

/** Room above and below a line drawing, as a share of its height, so edge lines stay whole. */
export const LINE_MARGIN = 0.08;

/**
 * One repeat unit (or a whole icon) as a line drawing: an SVG whose tiles join
 * like the artwork's. It is black, for use as a mask over any
 * color. `height` is about how tall the unit is shown in pixels, which sets
 * the line width.
 */
export function lineDrawingSvg(
  { width, height, shapes }: Drawing,
  { repeat, height: shown }: { readonly repeat: Repeat; readonly height: number },
): string {
  const unit = height / shown;
  // The next row of a pattern starts right below, so it finishes the lines on the edge.
  const pad = repeat === "area" ? 0 : height * LINE_MARGIN;
  const round = (value: number) => Number(value.toFixed(3));
  const parts = drawingParts(shapes);
  const line = (d: string, size: number, rest = "") =>
    d === "" ? "" : `<path d="${d}" stroke-width="${round(size * unit)}"${rest}/>`;
  // A whole number of dashes per unit, so the center line runs on across tiles.
  const dash = (length: number, wanted: number) => {
    const step = round(length / Math.max(2, 2 * Math.round(length / unit / wanted / 2)));
    return ` stroke-dasharray="${step} ${step}" opacity=".5"`;
  };
  const { points, handles } = parts.counts;
  // A small picture has room for few markers: then only the points, smaller, or none.
  // A pattern shows many repeats at once, where small points are only noise.
  const fits = (count: number) => count * MARKER_ROOM <= (width / unit) * shown;
  const markers = fits(points + handles)
    ? line(parts.handles, 1, ' opacity=".6"') +
      line(parts.controls, 5, ' stroke-linecap="round"') +
      line(parts.points, 6, ' stroke-linecap="square"')
    : fits(points) && repeat !== "area"
      ? line(parts.points, 3.5, ' stroke-linecap="square"')
      : "";
  const art = `<g id="a">${line(parts.outline, 1.5, ' stroke-linejoin="round"')}${markers}</g>`;
  // Lines and dots on a tile's edge are finished by its neighbors.
  const neighbors = neighborsOf(repeat)
    .map(([x, y]) => `<use href="#a" x="${x * width}"${y === 0 ? "" : ` y="${y * height}"`}/>`)
    .join("");
  const edges =
    `M0 ${0 - pad}V${height + pad}M${width} ${0 - pad}V${height + pad}` +
    (repeat === "area" ? `M0 0H${width}M0 ${height}H${width}` : "");
  const guides =
    line(`M0 ${height / 2}H${width}`, 1, dash(width, 6)) +
    line(`M${width / 2} ${0 - pad}V${height + pad}`, 1, dash(height + 2 * pad, 6)) +
    (repeat === "once" ? "" : line(edges, 1, ' opacity=".5"'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${round(0 - pad)} ${width} ${round(height + 2 * pad)}" width="${width}" height="${round(height + 2 * pad)}" fill="none" stroke="#000">${guides}${art}${neighbors}</svg>`;
}

/** The same line drawing as a CSS `url()`. */
export function lineDrawing(...args: Parameters<typeof lineDrawingSvg>): string {
  return `url("data:image/svg+xml,${encodeURIComponent(lineDrawingSvg(...args))}")`;
}
