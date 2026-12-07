import { describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY, parseThemeChoice } from "./theme";

describe("theme", () => {
  it("accepts only known stored values", () => {
    expect(parseThemeChoice("dark")).toBe("dark");
    expect(parseThemeChoice("light")).toBe("light");
    expect(parseThemeChoice("blue")).toBe("system");
    expect(parseThemeChoice(null)).toBe("system");
  });

  it("init script reads the same storage key", () => {
    expect(THEME_INIT_SCRIPT).toContain(JSON.stringify(THEME_STORAGE_KEY));
  });
});
