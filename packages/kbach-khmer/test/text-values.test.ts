import { describe, expect, it } from "vitest";
import {
  exportBorderSvg,
  exportPatternSvg,
  renderBorder,
  renderDrawing,
  renderIcon,
  renderLoader,
  renderPattern,
} from "../src/index.js";
import { devBook } from "./fixtures/dev-book.js";
import { devBrickPattern } from "./fixtures/dev-brick-pattern.js";
import { devGeometricBorder } from "./fixtures/dev-geometric-border.js";
import { devLoader } from "./fixtures/dev-loader.js";

const drawing = {
  width: 40,
  height: 10,
  shapes: [{ type: "rect", x: 4, y: 2, width: 8, height: 6 }],
} as const;

/** Every option that takes a number, with a call that uses it. Form inputs give text. */
const calls: readonly [string, (value: never) => unknown][] = [
  ["renderBorder motifSize", (motifSize) => renderBorder(devGeometricBorder, { motifSize })],
  ["renderPattern motifSize", (motifSize) => renderPattern(devBrickPattern, { motifSize })],
  ["exportBorderSvg width", (width) => exportBorderSvg(devGeometricBorder, { width })],
  [
    "exportPatternSvg height",
    (height) => exportPatternSvg(devBrickPattern, { width: 100, height }),
  ],
  ["renderIcon size", (size) => renderIcon(devBook, { size })],
  ["renderLoader size", (size) => renderLoader(devLoader, { size })],
  ["renderLoader duration", (duration) => renderLoader(devLoader, { duration })],
  ["renderLoader value", (value) => renderLoader(devLoader, { value })],
  ["renderDrawing width", (width) => renderDrawing(drawing, { color: "#224466", width })],
];

describe("text where a number belongs", () => {
  it.each(calls)("%s shows the text in quotes", (_name, call) => {
    expect(() => call("48" as never)).toThrow(/number.*; received "48"$/);
    expect(() => call("" as never)).toThrow(/number.*; received ""$/);
    expect(() => call(Number.NaN as never)).toThrow(/number.*; received NaN$/);
  });
});
