import { describe, expect, it } from "vitest";
import { resolveLocale } from "./resolve";

describe("choosing the interface language", () => {
  it.each([
    ["the saved choice over the browser", "en", "km", "en"],
    ["a saved Khmer choice", "km", "en-US,en;q=0.9", "km"],
    ["the browser when the cookie is unknown", "xx", "km", "km"],
    ["the browser when the cookie is empty", "", "km", "km"],
    ["a regional browser language", undefined, "km-KH,en;q=0.8", "km"],
    ["the highest quality, not the first", undefined, "en;q=0.8, km;q=0.9", "km"],
    ["the first of equal qualities", undefined, "en,km", "en"],
    ["the best supported language", undefined, "fr,km;q=0.7,en;q=0.3", "km"],
    ["English for other languages", undefined, "fr-FR,fr;q=0.9", "en"],
    ["English when Khmer is refused", undefined, "km;q=0", "en"],
    ["English for a broken header", undefined, "km;q=x,;;,", "en"],
    ["English for an empty header", undefined, "", "en"],
    ["English without a header", undefined, null, "en"],
  ])("uses %s", (_, cookie, header, expected) => {
    expect(resolveLocale(cookie, header)).toBe(expected);
  });
});
