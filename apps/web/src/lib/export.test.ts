import { describe, expect, it } from "vitest";
import { KbachKhmerError } from "kbach-khmer";
import { describeError } from "./errors";
import { dimensionIssue, exportPixels, PNG_LIMITS, checkPngSize } from "./export";

describe("checkPngSize", () => {
  it("accepts sizes within the limits", () => {
    expect(checkPngSize(1280, 16)).toBeNull();
    expect(checkPngSize(PNG_LIMITS.maxDimension, PNG_LIMITS.maxDimension)).toBeNull();
  });

  it.each([
    [0, 16, "pngWidth"],
    [1.5, 16, "pngWidth"],
    [PNG_LIMITS.maxDimension + 1, 16, "pngWidth"],
    [100, 0, "pngHeight"],
    [100, Number.NaN, "pngHeight"],
  ])("rejects %s × %s", (width, height, key) => {
    expect(checkPngSize(width, height)).toEqual({ key, max: PNG_LIMITS.maxDimension });
  });
});

describe("describeError", () => {
  it("turns library errors into field sentences", () => {
    const error = new KbachKhmerError("INVALID_OPTION", "options.width", "must be a whole number");
    expect(describeError(error)).toEqual({
      key: "width",
      detail: "Width must be a whole number.",
    });
  });

  it("falls back for other errors", () => {
    expect(describeError(new Error("Canvas failed"))).toEqual({
      key: "general",
      detail: "Canvas failed",
    });
    expect(describeError("nope")).toEqual({ key: "general", detail: null });
  });
});

describe("export form dimensions", () => {
  it("uses an automatic height only for an empty field", () => {
    expect(exportPixels("", 20)).toBe(20);
    for (const bad of ["", "0x25", "-", "2.1", "2e3", " "]) expect(exportPixels(bad)).toBeNaN();
    expect(exportPixels("-", 20)).toBeNaN();
    for (const pixels of ["1280", " 1280 ", "1280px", "1280 PX"]) {
      expect(exportPixels(pixels)).toBe(1280);
    }
    for (const bad of ["px", "12 80", "80rem", "50%"]) expect(exportPixels(bad, 20)).toBeNaN();
  });
  it("distinguishes raster and vector limits", () => {
    expect(dimensionIssue(5000, 20, false)).toBeNull();
    expect(dimensionIssue(5000, 20, true)?.key).toBe("pngWidth");
    expect(dimensionIssue(50, NaN, false)?.key).toBe("height");
  });
});
