/**
 * Path data (`d`): every SVG command, absolute or relative. Lines, cubic and
 * quadratic curves are read exactly (a quadratic curve is a special case of a
 * cubic one). Arcs become cubic curves within 0.03 % of their radius, and the
 * result says so.
 */
import type { OutlineSegment } from "kbach-khmer";
import type { Point } from "./polygon.js";

export interface Subpath {
  readonly start: Point;
  readonly segments: OutlineSegment[];
  /** Ended with Z (or z). An open filled subpath is filled as if closed. */
  readonly closed: boolean;
}

export type PathResult =
  | {
      readonly ok: true;
      readonly subpaths: Subpath[];
      /** The path had an elliptical arc, which was converted to curves. */
      readonly arcs: boolean;
    }
  | { readonly ok: false; readonly detail: string };

/** What each command takes: `n` a number, `f` an arc flag (a single 0 or 1). */
const ARGUMENTS: Record<string, string> = {
  M: "nn",
  L: "nn",
  H: "n",
  V: "n",
  C: "nnnnnn",
  S: "nnnn",
  Q: "nnnn",
  T: "nn",
  A: "nnnffnn",
  Z: "",
};
const SEPARATORS = /[\s,]*/y;
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;

export function parsePath(d: string): PathResult {
  let at = 0;
  const read = (pattern: RegExp): string | null => {
    pattern.lastIndex = at;
    const text = pattern.exec(d)?.[0] ?? null;
    if (text !== null) at = pattern.lastIndex;
    return text;
  };
  const invalid = (detail: string): PathResult => ({ ok: false, detail });

  const subpaths: Subpath[] = [];
  let segments: OutlineSegment[] | null = null;
  let arcs = false;
  let [x, y] = [0, 0];
  let [startX, startY] = [0, 0];
  /** The previous curve's last control point, for S and T. */
  let control: Point | null = null;
  let previous = "";
  let command = "";

  const finish = (closed: boolean) => {
    if (segments) subpaths.push({ start: [startX, startY], segments, closed });
    segments = null;
  };

  for (;;) {
    read(SEPARATORS);
    if (at >= d.length) break;
    const char = d[at]!;
    if (/[A-Za-z]/.test(char)) {
      if (!(char.toUpperCase() in ARGUMENTS)) return invalid(`unknown command “${char}”`);
      if (command === "" && char.toUpperCase() !== "M") {
        return invalid("path data must start with M");
      }
      command = char;
      at += 1;
    } else if (!/[-+.\d]/.test(char)) {
      return invalid(`unexpected character “${char}”`);
    } else if (command === "") {
      return invalid("path data must start with M");
    } else if (command.toUpperCase() === "Z") {
      return invalid("numbers after Z");
    } else if (command.toUpperCase() === "M") {
      // Further coordinate pairs after M are implicit line-to commands.
      command = command === "m" ? "l" : "L";
    }

    const upper = command.toUpperCase();
    const takes = ARGUMENTS[upper]!;
    const v: number[] = [];
    for (const type of takes) {
      read(SEPARATORS);
      const text = type === "f" ? read(/[01]/y) : read(NUMBER);
      if (text === null) {
        const found = d[at];
        return found !== undefined && !/[A-Za-z]/.test(found) && type === "n"
          ? invalid(`unexpected character “${found}”`)
          : invalid(`${command} needs ${takes.length} number(s)`);
      }
      const value = Number(text);
      if (!Number.isFinite(value)) return invalid(`the number ${text.slice(0, 20)} is too large`);
      v.push(value);
    }
    const [ox, oy] = command === upper ? [0, 0] : [x, y];

    if (upper === "M") {
      finish(false);
      [x, y] = [ox + v[0]!, oy + v[1]!];
      [startX, startY] = [x, y];
      segments = [];
    } else if (upper === "Z") {
      finish(true);
      [x, y] = [startX, startY];
    } else {
      // A segment after Z without M starts a new subpath at the last start point.
      const out: OutlineSegment[] = (segments ??= []);
      const curve = (x1: number, y1: number, x2: number, y2: number, ex: number, ey: number) => {
        out.push(["C", x1, y1, x2, y2, ex, ey]);
        [x, y] = [ex, ey];
      };
      const quadratic = (cx: number, cy: number, ex: number, ey: number) => {
        control = [cx, cy];
        curve(
          x + (2 / 3) * (cx - x),
          y + (2 / 3) * (cy - y),
          ex + (2 / 3) * (cx - ex),
          ey + (2 / 3) * (cy - ey),
          ex,
          ey,
        );
      };
      /** The mirrored control point, when the previous command was the same kind of curve. */
      const mirrored = (kinds: string): Point =>
        control && kinds.includes(previous) ? [2 * x - control[0], 2 * y - control[1]] : [x, y];

      switch (upper) {
        case "H":
          x = ox + v[0]!;
          out.push(["L", x, y]);
          break;
        case "V":
          y = oy + v[0]!;
          out.push(["L", x, y]);
          break;
        case "L":
          [x, y] = [ox + v[0]!, oy + v[1]!];
          out.push(["L", x, y]);
          break;
        case "C":
          control = [ox + v[2]!, oy + v[3]!];
          curve(ox + v[0]!, oy + v[1]!, control[0], control[1], ox + v[4]!, oy + v[5]!);
          break;
        case "S": {
          const [x1, y1] = mirrored("CS");
          control = [ox + v[0]!, oy + v[1]!];
          curve(x1, y1, control[0], control[1], ox + v[2]!, oy + v[3]!);
          break;
        }
        case "Q":
          quadratic(ox + v[0]!, oy + v[1]!, ox + v[2]!, oy + v[3]!);
          break;
        case "T": {
          const [cx, cy] = mirrored("QT");
          quadratic(cx, cy, ox + v[0]!, oy + v[1]!);
          break;
        }
        case "A": {
          const end: Point = [ox + v[5]!, oy + v[6]!];
          const pieces = arcToCurves([x, y], v[0]!, v[1]!, v[2]!, v[3] === 1, v[4] === 1, end);
          arcs ||= pieces.some((piece) => piece[0] === "C");
          out.push(...pieces);
          [x, y] = end;
          break;
        }
      }
    }
    previous = upper;
  }
  finish(false);
  return { ok: true, subpaths, arcs };
}

/** Distance of the control points that makes a cubic follow `angle` radians of a unit circle. */
const handle = (angle: number) => (4 / 3) * Math.tan(angle / 4);

/** An SVG endpoint arc as cubic curves (SVG 2, appendix B.2.4), split at the ellipse's axes. */
function arcToCurves(
  from: Point,
  rxIn: number,
  ryIn: number,
  rotation: number,
  large: boolean,
  sweep: boolean,
  to: Point,
): OutlineSegment[] {
  if (from[0] === to[0] && from[1] === to[1]) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0) return [["L", to[0], to[1]]];
  const cos = Math.cos((rotation * Math.PI) / 180);
  const sin = Math.sin((rotation * Math.PI) / 180);
  const dx = (from[0] - to[0]) / 2;
  const dy = (from[1] - to[1]) / 2;
  const px = cos * dx + sin * dy;
  const py = -sin * dx + cos * dy;
  // Radii too small to reach the end point are scaled up, as SVG requires.
  const reach = (px / rx) ** 2 + (py / ry) ** 2;
  if (reach > 1) {
    rx *= Math.sqrt(reach);
    ry *= Math.sqrt(reach);
  }
  const k = Math.sqrt(Math.max(0, 1 / ((px / rx) ** 2 + (py / ry) ** 2) - 1));
  const side = large === sweep ? -k : k;
  const ux = (side * py) / ry;
  const uy = (-side * px) / rx;
  const cx = cos * ux * rx - sin * uy * ry + (from[0] + to[0]) / 2;
  const cy = sin * ux * rx + cos * uy * ry + (from[1] + to[1]) / 2;
  const first = Math.atan2(py / ry - uy, px / rx - ux);
  let last = Math.atan2(-py / ry - uy, -px / rx - ux);
  if (sweep && last <= first) last += 2 * Math.PI;
  if (!sweep && last >= first) last -= 2 * Math.PI;

  // Splitting at the axes puts the outermost points on the real ellipse.
  const quarter = Math.PI / 2;
  const cuts = [first];
  const step = sweep ? 1 : -1;
  const next = sweep ? Math.floor(first / quarter) + 1 : Math.ceil(first / quarter) - 1;
  for (let q = next; (last - q * quarter) * step > 1e-9; q += step) {
    if ((q * quarter - first) * step > 1e-9) cuts.push(q * quarter);
  }
  cuts.push(last);

  const place = (ex: number, ey: number): Point => [
    cos * ex * rx - sin * ey * ry + cx,
    sin * ex * rx + cos * ey * ry + cy,
  ];
  const out: OutlineSegment[] = [];
  for (let i = 1; i < cuts.length; i += 1) {
    const [a, b] = [cuts[i - 1]!, cuts[i]!];
    const h = handle(b - a);
    const p1 = place(Math.cos(a) - h * Math.sin(a), Math.sin(a) + h * Math.cos(a));
    const p2 = place(Math.cos(b) + h * Math.sin(b), Math.sin(b) - h * Math.cos(b));
    const end = i === cuts.length - 1 ? to : place(Math.cos(b), Math.sin(b));
    out.push(["C", p1[0], p1[1], p2[0], p2[1], end[0], end[1]]);
  }
  return out;
}

/** An ellipse as four curves, clockwise from its rightmost point. */
export function ellipsePath(cx: number, cy: number, rx: number, ry: number): Subpath {
  return roundedRectPath(cx - rx, cy - ry, 2 * rx, 2 * ry, rx, ry);
}

/** A rectangle with elliptical corners, clockwise from the end of its top left corner. */
export function roundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  rx: number,
  ry: number,
): Subpath {
  const h = handle(Math.PI / 2);
  const [right, bottom] = [x + width, y + height];
  // Distance from a corner of the box to the control point beside it.
  const [ix, iy] = [rx * (1 - h), ry * (1 - h)];
  return {
    start: [x + rx, y],
    segments: [
      ["L", right - rx, y],
      ["C", right - ix, y, right, y + iy, right, y + ry],
      ["L", right, bottom - ry],
      ["C", right, bottom - iy, right - ix, bottom, right - rx, bottom],
      ["L", x + rx, bottom],
      ["C", x + ix, bottom, x, bottom - iy, x, bottom - ry],
      ["L", x, y + ry],
      ["C", x, y + iy, x + ix, y, x + rx, y],
    ],
    closed: true,
  };
}
