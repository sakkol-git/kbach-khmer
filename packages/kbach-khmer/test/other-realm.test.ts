import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { renderBorder, renderIcon, renderLoader, renderPattern } from "../src/index.js";
import { devBook } from "./fixtures/dev-book.js";
import { devBrickPattern } from "./fixtures/dev-brick-pattern.js";
import { devGeometricBorder } from "./fixtures/dev-geometric-border.js";
import { devLoader } from "./fixtures/dev-loader.js";

/** A copy made of another realm's objects, as Jest, an iframe and `node:vm` give them. */
const elsewhere = <T>(asset: T): T =>
  runInNewContext("JSON.parse(text)", { text: JSON.stringify(asset) }) as T;

describe("an asset from another realm", () => {
  it("really has other prototypes in this test", () => {
    expect(Object.getPrototypeOf(elsewhere(devBook))).not.toBe(Object.prototype);
  });

  it("draws the same as the original", () => {
    expect(renderIcon(elsewhere(devBook))).toEqual(renderIcon(devBook));
    expect(renderLoader(elsewhere(devLoader))).toEqual(renderLoader(devLoader));
    expect(renderBorder(elsewhere(devGeometricBorder))).toEqual(renderBorder(devGeometricBorder));
    expect(renderPattern(elsewhere(devBrickPattern))).toEqual(renderPattern(devBrickPattern));
  });

  it("still refuses an instance of a class", () => {
    class Icon {
      constructor() {
        Object.assign(this, devBook);
      }
    }
    expect(() => renderIcon(new Icon() as never)).toThrow(/^asset: must be a plain object/);
  });
});
