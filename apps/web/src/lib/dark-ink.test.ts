import { describe, expect, it } from "vitest";
import { DEFAULT_COLOR, inkTheme, luminance, shownInk } from "./artwork";
import { darkInk } from "./dark-ink";

const contrast = (a: string, b: string) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** --neutral-1, -2 and -4 of the dark theme: page, canvas and checkerboard. */
const GROUNDS = ["#0d0d0d", "#141413", "#252422"];

describe("darkInk", () => {
  it("reads well on every dark ground, whatever the color", () => {
    const steps = ["00", "33", "66", "99", "cc", "ff"];
    for (const r of steps)
      for (const g of steps)
        for (const b of steps)
          for (const ground of GROUNDS)
            expect(contrast(darkInk(`#${r}${g}${b}`), ground), r + g + b).toBeGreaterThan(4);
  });

  it("keeps the hue: green stays green, red red and blue blue", () => {
    const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const strongest = (hex: string) => parts(hex).indexOf(Math.max(...parts(hex)));
    for (const color of [DEFAULT_COLOR, "#a3312a", "#2f4b7c"])
      expect(strongest(darkInk(color)), color).toBe(strongest(color));
  });

  it("leaves a color that is light enough alone", () => {
    expect(darkInk("#ffffff")).toBe("#ffffff");
    expect(shownInk("#d8c08a")).toBe("#d8c08a");
  });
});

describe("shownInk", () => {
  it("keeps the chosen color on a light page", () => {
    expect(shownInk(DEFAULT_COLOR)).toBe(`light-dark(${DEFAULT_COLOR}, ${darkInk(DEFAULT_COLOR)})`);
  });

  it("gives only very light artwork a ground of its own", () => {
    expect(inkTheme("#262626")).toBeUndefined();
    expect(inkTheme("#ffffff")).toBe("dark");
  });
});
