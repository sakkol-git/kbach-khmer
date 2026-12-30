import { describe, expect, it } from "vitest";
import { matchesSearch } from "./study-search";

const about = "young-naga-border Young naga border ក្បាច់\u200bកូន\u200bនាគ Naga forms";

describe("matchesSearch", () => {
  it("matches everything when nothing is typed", () => {
    expect(matchesSearch(about, "")).toBe(true);
    expect(matchesSearch(about, "  ")).toBe(true);
  });
  it("finds each word in any order and case", () => {
    expect(matchesSearch(about, "Border YOUNG")).toBe(true);
    expect(matchesSearch(about, "young lotus")).toBe(false);
  });
  it("finds a word in the plural", () => {
    expect(matchesSearch(about, "borders")).toBe(true);
    expect(matchesSearch(about, "nagas forms")).toBe(true);
    expect(matchesSearch(about, "icons")).toBe(false);
  });
  it("finds an ID typed with hyphens", () => {
    expect(matchesSearch(about, "young-naga")).toBe(true);
  });
  it("finds Khmer with or without zero-width spaces", () => {
    expect(matchesSearch(about, "កូននាគ")).toBe(true);
    expect(matchesSearch(about, "កូន\u200bនាគ")).toBe(true);
  });
  it.each([
    [
      "TA for DA below a letter",
      "\u17a2\u178e\u17d2\u178a\u17be\u1780",
      "\u17a2\u178e\u17d2\u178f\u17be\u1780",
    ],
    ["a mark after the vowel", "\u1785\u17b6\u1794\u17c9\u17b8", "\u1785\u17b6\u1794\u17b8\u17c9"],
    [
      "a sign before the vowel",
      "\u1791\u17c6\u1796\u17b6\u17c6\u1784",
      "\u1791\u17c6\u1796\u17c6\u17b6\u1784",
    ],
  ])("finds Khmer that looks the same: %s", (_case, name, typed) => {
    expect(typed).not.toBe(name);
    expect(matchesSearch(name, typed)).toBe(true);
    expect(matchesSearch(typed, name)).toBe(true);
  });
});
