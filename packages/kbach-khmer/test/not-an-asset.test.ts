import { describe, expect, it } from "vitest";
import { renderBorder, renderIcon, renderLoader, renderPattern } from "../src/index.js";
import * as wholeModule from "../src/studies/romduol.js";

const functions = [renderBorder, renderPattern, renderIcon, renderLoader] as const;
const HINT =
  'pass the object that "kbach-khmer/studies/<study-id>" or another asset module exports';

describe.each(functions.map((draw) => [draw.name, draw as (asset: unknown) => unknown] as const))(
  "%s with something that is not an asset",
  (_name, draw) => {
    it.each([
      ["an id", "kbach-angkor-border", '"kbach-angkor-border"'],
      ["a name the module does not export", undefined, "undefined"],
      ["a list", [], "an array"],
      ["a function", () => 1, "a function"],
      ["an instance of a class", new Map(), "an object"],
    ])("names %s", (_case, value, shown) => {
      expect(() => draw(value)).toThrow(
        expect.objectContaining({
          code: "INVALID_ASSET",
          path: "asset",
          message: `asset: must be a plain object; received ${shown}. Instead, ${HINT}`,
        }),
      );
    });

    it.each([
      ["a whole module", wholeModule],
      ["a record from studies.json", { id: "romduol", kind: "icon", nameEn: "Romduol" }],
      ["an answer from the catalog that still wraps the asset", { asset: wholeModule.romduol }],
    ])("explains %s", (_case, value) => {
      expect(() => draw(value)).toThrow(
        expect.objectContaining({
          code: "UNSUPPORTED_SCHEMA_VERSION",
          path: "asset.schemaVersion",
          message: `asset.schemaVersion: is missing, so this is not an asset. Instead, ${HINT}`,
        }),
      );
    });
  },
);

it("shows any value that an option gets, even an object without a prototype", () => {
  const size = Object.create(null) as never;
  expect(() => renderIcon(wholeModule.romduol, { size })).toThrow(/; received an object$/);
});
