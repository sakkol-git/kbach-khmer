import { describe, expect, it } from "vitest";
import { pageItems, pageRange } from "./pagination";

describe("page numbers", () => {
  it("lists every page when there are few", () => {
    expect(pageItems(2, 6)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(pageItems(0, 7)).toHaveLength(7);
  });

  it("keeps the first, last and neighboring pages, always in seven places", () => {
    expect(pageItems(0, 20)).toEqual([0, 1, 2, 3, 4, null, 19]);
    expect(pageItems(9, 20)).toEqual([0, null, 8, 9, 10, null, 19]);
    expect(pageItems(19, 20)).toEqual([0, null, 15, 16, 17, 18, 19]);
    for (const total of [8, 9, 20]) {
      for (let page = 0; page < total; page += 1) {
        const items = pageItems(page, total);
        expect(items).toHaveLength(7);
        for (const near of [0, page - 1, page, page + 1, total - 1]) {
          if (near >= 0 && near < total) expect(items).toContain(near);
        }
        // A gap that hid one page would take the place of its number.
        items.forEach((item, i) => {
          if (item === null) expect(Number(items[i + 1]) - Number(items[i - 1])).toBeGreaterThan(2);
        });
      }
    }
  });

  it("says which items are shown", () => {
    const noun = ["result", "results"] as const;
    expect(pageRange({ page: 2, size: 24, totalItems: 138 }, noun)).toBe("49–72 of 138 results");
    expect(pageRange({ page: 5, size: 24, totalItems: 138 }, noun)).toBe("121–138 of 138 results");
    expect(pageRange({ page: 1, size: 24, totalItems: 25 }, noun)).toBe("25 of 25 results");
    expect(pageRange({ page: 0, size: 24, totalItems: 1 }, noun)).toBe("1 result");
  });
});
