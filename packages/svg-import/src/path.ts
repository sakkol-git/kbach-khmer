/**
 * Path data (`d`) with straight segments only: M, L, H, V and Z, absolute or
 * relative. Curves and arcs are reported, never approximated.
 */
import type { Point } from "./polygon.js";

export interface Subpath {
  readonly points: Point[];
  /** Ended with Z (or z). An open filled subpath is filled as if closed. */
  readonly closed: boolean;
}

export type PathResult =
  | { readonly ok: true; readonly subpaths: Subpath[] }
  | { readonly ok: false; readonly reason: "curve"; readonly command: string }
  | { readonly ok: false; readonly reason: "invalid"; readonly detail: string };

const CURVE_COMMANDS = "CcSsQqTtAa";
const ARG_COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Z: 0 };
const TOKEN = /([A-Za-z])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([\s,]+)|(.)/g;

export function parsePath(d: string): PathResult {
  const tokens: (string | number)[] = [];
  for (const match of d.matchAll(TOKEN)) {
    if (match[1]) {
      if (CURVE_COMMANDS.includes(match[1])) {
        return { ok: false, reason: "curve", command: match[1] };
      }
      if (!"MmLlHhVvZz".includes(match[1])) {
        return { ok: false, reason: "invalid", detail: `unknown command “${match[1]}”` };
      }
      tokens.push(match[1]);
    } else if (match[2]) {
      tokens.push(Number(match[2]));
    } else if (match[4]) {
      return { ok: false, reason: "invalid", detail: `unexpected character “${match[4]}”` };
    }
  }
  if (tokens.length === 0) return { ok: true, subpaths: [] };
  if (typeof tokens[0] !== "string" || tokens[0].toUpperCase() !== "M") {
    return { ok: false, reason: "invalid", detail: "path data must start with M" };
  }

  const subpaths: Subpath[] = [];
  let current: Point[] | null = null;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let i = 0;
  let command = "M";

  const finish = (closed: boolean) => {
    if (current && current.length > 0) subpaths.push({ points: current, closed });
    current = null;
  };

  while (i < tokens.length) {
    const token = tokens[i];
    if (typeof token === "string") {
      command = token;
      i += 1;
    } else if (command.toUpperCase() === "Z") {
      return { ok: false, reason: "invalid", detail: "numbers after Z" };
    }
    const upper = command.toUpperCase();
    const relative = command !== upper;
    const count = ARG_COUNT[upper] ?? 0;
    const args: number[] = [];
    for (let k = 0; k < count; k += 1) {
      const value = tokens[i];
      if (typeof value !== "number") {
        return { ok: false, reason: "invalid", detail: `${command} needs ${count} number(s)` };
      }
      args.push(value);
      i += 1;
    }
    switch (upper) {
      case "M": {
        finish(false);
        x = (relative ? x : 0) + args[0]!;
        y = (relative ? y : 0) + args[1]!;
        startX = x;
        startY = y;
        current = [[x, y]];
        // Further coordinate pairs after M are implicit line-to commands.
        command = relative ? "l" : "L";
        break;
      }
      case "Z":
        if (current) {
          finish(true);
        }
        x = startX;
        y = startY;
        break;
      default: {
        if (upper === "L") {
          x = (relative ? x : 0) + args[0]!;
          y = (relative ? y : 0) + args[1]!;
        } else if (upper === "H") {
          x = (relative ? x : 0) + args[0]!;
        } else {
          y = (relative ? y : 0) + args[0]!;
        }
        // A segment after Z without M starts a new subpath at the last start point.
        current ??= [[startX, startY]];
        current.push([x, y]);
      }
    }
  }
  finish(false);
  return { ok: true, subpaths };
}
