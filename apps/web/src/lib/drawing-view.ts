/**
 * How an asset is drawn: the outline, points and curve handles read from its
 * own geometry, as SVG path data in user units. Nothing here is guessed or
 * added, and it says nothing about traditional drawing methods.
 */
import type { BorderShape, Drawing } from "kbach-khmer";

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

  const dots = (list: readonly Point[]) => list.map(([x, y]) => `M${x} ${y}h0`).join("");
  return {
    outline,
    handles,
    points: dots(points),
    controls: dots(controls),
    counts: { shapes: shapes.length, points: points.length, handles: controls.length },
  };
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

/** For example "2 shapes, 5 points, 8 curve handles". */
export function describeParts({ counts }: DrawingParts): string {
  return [
    plural(counts.shapes, "shape"),
    plural(counts.points, "point"),
    ...(counts.handles > 0 ? [plural(counts.handles, "curve handle")] : []),
  ].join(", ");
}

/** Beyond this the markers cover the artwork they explain. */
export const MAX_MARKERS = 800;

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
  { repeats, height: shown }: { readonly repeats: boolean; readonly height: number },
): string {
  const unit = height / shown;
  const pad = height * LINE_MARGIN;
  const round = (value: number) => Number(value.toFixed(3));
  const parts = drawingParts(shapes);
  const line = (d: string, size: number, rest = "") =>
    d === "" ? "" : `<path d="${d}" stroke-width="${round(size * unit)}"${rest}/>`;
  // A whole number of dashes per unit, so the center line runs on across tiles.
  const dash = (length: number, wanted: number) => {
    const step = round(length / Math.max(2, 2 * Math.round(length / unit / wanted / 2)));
    return ` stroke-dasharray="${step} ${step}" opacity=".5"`;
  };
  const markers =
    parts.counts.points + parts.counts.handles <= MAX_MARKERS
      ? line(parts.handles, 1, ' opacity=".6"') +
        line(parts.controls, 5, ' stroke-linecap="round"') +
        line(parts.points, 6, ' stroke-linecap="square"')
      : "";
  const art = `<g id="a">${line(parts.outline, 1.5, ' stroke-linejoin="round"')}${markers}</g>`;
  // Lines and dots on a tile's edge are finished by its neighbors.
  const neighbors = repeats ? `<use href="#a" x="${-width}"/><use href="#a" x="${width}"/>` : "";
  const guides =
    line(`M0 ${height / 2}H${width}`, 1, dash(width, 6)) +
    line(`M${width / 2} ${-pad}V${height + pad}`, 1, dash(height + 2 * pad, 6)) +
    (repeats
      ? line(`M0 ${-pad}V${height + pad}M${width} ${-pad}V${height + pad}`, 1, ' opacity=".5"')
      : "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${round(-pad)} ${width} ${round(height + 2 * pad)}" width="${width}" height="${round(height + 2 * pad)}" fill="none" stroke="#000">${guides}${art}${neighbors}</svg>`;
}

/** The same line drawing as a CSS `url()`. */
export function lineDrawing(...args: Parameters<typeof lineDrawingSvg>): string {
  return `url("data:image/svg+xml,${encodeURIComponent(lineDrawingSvg(...args))}")`;
}
