/** SVG `transform` lists as 2D affine matrices `[a, b, c, d, e, f]`. */
import { parseNumberList } from "./values.js";

/** Maps (x, y) to (a·x + c·y + e, b·x + d·y + f), as in SVG `matrix()`. */
export type Matrix = readonly [number, number, number, number, number, number];

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** `m · n`: apply `n` first, then `m`. */
export function multiply(m: Matrix, n: Matrix): Matrix {
  const [a, b, c, d, e, f] = m;
  const [a2, b2, c2, d2, e2, f2] = n;
  return [
    a * a2 + c * b2,
    b * a2 + d * b2,
    a * c2 + c * d2,
    b * c2 + d * d2,
    a * e2 + c * f2 + e,
    b * e2 + d * f2 + f,
  ];
}

export function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

const RAD = Math.PI / 180;

/**
 * Parse a transform list. Returns `null` when the syntax is not understood,
 * so the caller can name the attribute instead of guessing.
 */
export function parseTransform(text: string): Matrix | null {
  let rest = text.trim();
  let result: Matrix = IDENTITY;
  const fn = /^(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)\s*,?\s*/;
  while (rest.length > 0) {
    const match = fn.exec(rest);
    if (!match) return null;
    const args = parseNumberList(match[2] ?? "");
    if (!args) return null;
    let m: Matrix;
    const [p = 0, q, r] = args;
    switch (match[1]) {
      case "matrix":
        if (args.length !== 6) return null;
        m = args as unknown as Matrix;
        break;
      case "translate":
        if (args.length < 1 || args.length > 2) return null;
        m = [1, 0, 0, 1, p, q ?? 0];
        break;
      case "scale":
        if (args.length < 1 || args.length > 2) return null;
        m = [p, 0, 0, q ?? p, 0, 0];
        break;
      case "rotate": {
        if (args.length !== 1 && args.length !== 3) return null;
        const cos = Math.cos(p * RAD);
        const sin = Math.sin(p * RAD);
        const rotation: Matrix = [cos, sin, -sin, cos, 0, 0];
        m =
          args.length === 3
            ? multiply(multiply([1, 0, 0, 1, q ?? 0, r ?? 0], rotation), [
                1,
                0,
                0,
                1,
                -(q ?? 0),
                -(r ?? 0),
              ])
            : rotation;
        break;
      }
      case "skewX":
        if (args.length !== 1) return null;
        m = [1, 0, Math.tan(p * RAD), 1, 0, 0];
        break;
      default:
        if (args.length !== 1) return null;
        m = [1, Math.tan(p * RAD), 0, 1, 0, 0];
    }
    result = multiply(result, m);
    rest = rest.slice(match[0].length);
  }
  return result;
}

const EPSILON = 1e-9;

function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
}

/** Only translation and axis-aligned scaling: rectangles stay rectangles. */
export function isAxisAligned(m: Matrix): boolean {
  return near(m[1], 0) && near(m[2], 0);
}

/**
 * The uniform scale factor when the matrix keeps circles circular (rotation,
 * reflection, uniform scale, translation), otherwise `null`.
 */
export function uniformScale(m: Matrix): number | null {
  const [a, b, c, d] = m;
  const rotationLike = near(a, d) && near(b, -c);
  const reflectionLike = near(a, -d) && near(b, c);
  if (!rotationLike && !reflectionLike) return null;
  return Math.hypot(a, b);
}

export function determinant(m: Matrix): number {
  return m[0] * m[3] - m[1] * m[2];
}
