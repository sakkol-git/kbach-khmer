import { describe, expect, it } from "vitest";
import { colorText, srgbToHex } from "./css-color";

describe("a CSS color for the library", () => {
  it.each([
    ["color(srgb 0.545098 0.368627 0.203922)", "#8b5e34"],
    ["color(srgb 1 0 0 / 1)", "#ff0000"],
    ["color(srgb -0.2 0.8 1.04)", "#00ccff"],
    ["color(srgb 1 0 0 / 0.5)", null],
    ["color(srgb none 0 0)", null],
    ["rgb(1, 2, 3)", null],
    ["", null],
  ])("turns %j into %j", (computed, hex) => {
    expect(srgbToHex(computed)).toBe(hex);
  });

  it.each([
    ["rgb(139, 94, 52)", "rgb(139, 94, 52)"],
    ["  --brand: oklch(62.3% 0.214 259.8);", "oklch(62.3% 0.214 259.8)"],
    ["color: #8b5e34;", "#8b5e34"],
    ["#8b5e34ff", "#8b5e34ff"],
    ["Navy", "Navy"],
    ["currentColor", null],
    ["var(--brand)", null],
    ["rgb(139, 94", null],
    ["rgb(var(--brand))", null],
    ["red; background: blue", null],
    ["", null],
  ])("finds the color in %j", (text, color) => {
    expect(colorText(text)).toBe(color);
  });
});
