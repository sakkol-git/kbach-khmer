import { describe, expect, it } from "vitest";
import { SIDE_INIT_SCRIPT, SIDE_STORAGE_KEY } from "./catalog-side";

/** Runs the script with a stored value and returns the attributes it set. */
function run(stored: () => string | null) {
  const attributes: Record<string, string> = {};
  const document = {
    documentElement: { setAttribute: (name: string, value: string) => (attributes[name] = value) },
  };
  const localStorage = { getItem: (key: string) => (key === SIDE_STORAGE_KEY ? stored() : null) };
  new Function("document", "localStorage", SIDE_INIT_SCRIPT)(document, localStorage);
  return attributes;
}

describe("catalog options init script", () => {
  it("hides the options before first paint only when that was chosen", () => {
    expect(run(() => "hidden")).toEqual({ "data-catalog-side": "hidden" });
    expect(run(() => null)).toEqual({});
    expect(run(() => "other")).toEqual({});
  });

  it("leaves the options open when storage is blocked", () => {
    expect(
      run(() => {
        throw new Error("blocked");
      }),
    ).toEqual({});
  });
});
