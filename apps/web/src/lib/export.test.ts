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
    [0, 16, /Width/],
    [1.5, 16, /Width/],
    [PNG_LIMITS.maxDimension + 1, 16, /Width/],
    [100, 0, /Height/],
    [100, Number.NaN, /Height/],
  ])("rejects %s × %s", (width, height, message) => {
    expect(checkPngSize(width, height)).toMatch(message);
  });
});

describe("describeError", () => {
  it("turns library errors into field sentences", () => {
    const error = new KbachKhmerError("INVALID_OPTION", "options.width", "must be a whole number");
    expect(describeError(error)).toBe("Width must be a whole number.");
  });

  it("falls back for other errors", () => {
    expect(describeError(new Error("Canvas failed"))).toBe("Canvas failed");
    expect(describeError("nope")).toMatch(/Something went wrong/);
  });
});

describe("export form dimensions", () => {
  it("uses an automatic height only for an empty field", () => {
    expect(exportPixels("", 20)).toBe(20);
    for (const bad of ["", "0x25", "-", "2.1", "2e3", " "]) expect(exportPixels(bad)).toBeNaN();
    expect(exportPixels("-", 20)).toBeNaN();
  });
  it("distinguishes raster and vector limits", () => {
    expect(dimensionIssue(5000, 20, false)).toBeNull();
    expect(dimensionIssue(5000, 20, true)).toMatch(/Width/);
    expect(dimensionIssue(50, NaN, false)).toMatch(/Height/);
  });
});
