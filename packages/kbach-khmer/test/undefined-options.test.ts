import { expect, it } from "vitest";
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

// A component passes its optional props on like this. `pnpm typecheck` checks the types
// with `exactOptionalPropertyTypes`, which tells `undefined` from a missing option.
it("treats an undefined option like a missing one", () => {
  const color = undefined;
  const motifSize = undefined;
  const size = undefined;
  const label = undefined;
  const area = { width: 200, height: 100 };

  expect(renderBorder(devGeometricBorder, { color, motifSize })).toEqual(
    renderBorder(devGeometricBorder),
  );
  expect(
    exportBorderSvg(devGeometricBorder, { color, motifSize, width: 200, height: undefined }),
  ).toEqual(exportBorderSvg(devGeometricBorder, { width: 200 }));
  expect(renderPattern(devBrickPattern, { color, motifSize })).toEqual(
    renderPattern(devBrickPattern),
  );
  expect(exportPatternSvg(devBrickPattern, { color, motifSize, ...area })).toEqual(
    exportPatternSvg(devBrickPattern, area),
  );
  expect(renderIcon(devBook, { color, size, label })).toEqual(renderIcon(devBook));
  expect(
    renderLoader(devLoader, { color, size, label, duration: undefined, value: undefined }),
  ).toEqual(renderLoader(devLoader));
  const drawing = { width: devBook.grid, height: devBook.grid, shapes: devBook.shapes };
  expect(renderDrawing(drawing, { color: "#224466", width: undefined })).toEqual(
    renderDrawing(drawing, { color: "#224466" }),
  );
});
