import { describe, expect, it } from "vitest";
import {
  KbachKhmerError,
  exportBorderSvg,
  exportPatternSvg,
  renderBorder,
  renderIcon,
  renderLoader,
  renderPattern,
} from "../src/index.js";
import { devBook } from "./fixtures/dev-book.js";
import { devBrickPattern } from "./fixtures/dev-brick-pattern.js";
import { devGeometricBorder } from "./fixtures/dev-geometric-border.js";
import { devLoader } from "./fixtures/dev-loader.js";

const assets = [
  [devGeometricBorder, "renderBorder"],
  [devBrickPattern, "renderPattern"],
  [devBook, "renderIcon"],
  [devLoader, "renderLoader"],
] as const;

const functions = {
  "horizontal-border": [renderBorder, exportBorderSvg],
  "repeating-pattern": [renderPattern, exportPatternSvg],
  icon: [renderIcon],
  loader: [renderLoader],
};

/** What `draw` throws. */
function errorFrom(draw: () => unknown): unknown {
  try {
    draw();
  } catch (error) {
    return error;
  }
  throw new Error("expected an error");
}

describe("an asset of another kind", () => {
  for (const [kind, draws] of Object.entries(functions)) {
    for (const [asset, right] of assets.filter(([other]) => other.kind !== kind)) {
      it.each(draws.map((draw) => [draw.name, draw] as const))(
        `%s names ${right} for a ${asset.kind}`,
        (_name, draw) => {
          const error = errorFrom(() => (draw as (asset: unknown) => unknown)(asset));
          expect(error).toBeInstanceOf(KbachKhmerError);
          expect(error).toMatchObject({
            code: "INVALID_ASSET",
            path: "asset.kind",
            message: `asset.kind: must be "${kind}"; received "${asset.kind}", which ${right} draws`,
          });
        },
      );
    }
  }

  it("shows a kind that does not exist", () => {
    const asset = { ...devBook, kind: "corner" };
    expect(errorFrom(() => renderIcon(asset as never))).toMatchObject({
      message: 'asset.kind: must be "icon"; received "corner"',
    });
  });
});
