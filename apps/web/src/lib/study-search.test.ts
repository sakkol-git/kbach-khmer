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
  it("finds an ID typed with hyphens", () => {
    expect(matchesSearch(about, "young-naga")).toBe(true);
  });
  it("finds Khmer with or without zero-width spaces", () => {
    expect(matchesSearch(about, "កូននាគ")).toBe(true);
    expect(matchesSearch(about, "កូន\u200bនាគ")).toBe(true);
  });
});
