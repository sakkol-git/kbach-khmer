import { describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "./theme";

/** Runs the script with a stored value and returns the attributes it set. */
function run(stored: string | null) {
  const attributes: Record<string, string> = {};
  const document = {
    documentElement: { setAttribute: (name: string, value: string) => (attributes[name] = value) },
  };
  const localStorage = { getItem: (key: string) => (key === THEME_STORAGE_KEY ? stored : null) };
  new Function("document", "localStorage", THEME_INIT_SCRIPT)(document, localStorage);
  return attributes;
}

describe("theme init script", () => {
  it("applies a stored choice", () => {
    expect(run("dark")).toEqual({ "data-theme": "dark" });
    expect(run("light")).toEqual({ "data-theme": "light" });
  });

  it("follows the system without a known choice", () => {
    expect(run(null)).toEqual({});
    expect(run("blue")).toEqual({});
  });
});
