import { describe, expect, it } from "vitest";
import {
  DEFAULT_COLOR,
  artworkImage,
  borderFill,
  iconFill,
  inheritedMask,
  inkOn,
  luminance,
  stageTheme,
} from "./artwork";
import { homeBorder, homeCollection } from "./study-entries";

const contrast = (a: string, b: string) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe("inkOn", () => {
  it("stays readable on any ground, including the hardest mid tones", () => {
    for (let v = 0; v < 256; v += 1) {
      const gray = `#${v.toString(16).padStart(2, "0").repeat(3)}`;
      expect(contrast(gray, inkOn(gray)), gray).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("stageTheme", () => {
  it("moves dark artwork to the light canvas and light artwork to the dark one", () => {
    expect(stageTheme("#262626")).toBe("light");
    expect(stageTheme("#2f4b7c")).toBe("light");
    expect(stageTheme("#ffffff")).toBe("dark");
  });

  it("lets mid tones follow the page", () => {
    expect(stageTheme("#8b5e34")).toBeUndefined();
    expect(stageTheme("#b7862b")).toBeUndefined();
    expect(stageTheme(DEFAULT_COLOR)).toBeUndefined();
  });

  it("keeps every color distinguishable from the canvas it lands on", () => {
    for (let v = 0; v < 256; v += 1) {
      const gray = `#${v.toString(16).padStart(2, "0").repeat(3)}`;
      const theme = stageTheme(gray);
      // Canvas colors: --neutral-2, light and dark.
      if (theme !== "dark") expect(contrast(gray, "#f8f8f6"), gray).toBeGreaterThan(1.9);
      if (theme !== "light") expect(contrast(gray, "#141413"), gray).toBeGreaterThan(2);
    }
  });
});

describe("artwork images", () => {
  it("draws every piece in the requested color", () => {
    for (const entry of homeCollection())
      expect(artworkImage(entry, "#a3312a")).toContain("a3312a");
  });

  it("repeats borders and never repeats icons", () => {
    const border = homeBorder();
    const icon = homeCollection().find((entry) => entry.kind === "icon");
    if (!icon) throw new Error("icon missing");
    expect(borderFill(border, "#a3312a").backgroundRepeat).toBe("repeat-x");
    expect(iconFill(icon, "#a3312a").backgroundRepeat).toBe("no-repeat");
    expect(inheritedMask("row").maskRepeat).toBe("repeat-x");
    expect(inheritedMask("once").maskRepeat).toBe("no-repeat");
    expect(inheritedMask("area").maskRepeat).toBe("repeat");
  });
});
