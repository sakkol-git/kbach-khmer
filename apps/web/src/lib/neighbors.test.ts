import { describe, expect, it, vi } from "vitest";
import type { PublicPage } from "./api/public";
import type { CatalogEntry } from "./catalog";
import { neighborsInPages, pickNeighbors } from "./neighbors";

const pieces = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, index) => ({ id: `p${from + index}` }) as CatalogEntry);

/** A list of `total` pieces in pages of `size`. */
function pages(total: number, size: number) {
  return vi.fn((page: number) =>
    Promise.resolve({
      items: pieces(page * size, Math.min(total, (page + 1) * size)),
      page,
      size,
      totalItems: total,
      totalPages: Math.ceil(total / size),
      closestSearch: null,
    } satisfies PublicPage),
  );
}

const ids = (entries: readonly CatalogEntry[] | undefined) => entries?.map(({ id }) => id);

describe("pickNeighbors", () => {
  it("takes the pieces after this one", () => {
    const near = pickNeighbors(pieces(0, 10), "p3", 4);
    expect(near?.previous?.id).toBe("p2");
    expect(near?.next?.id).toBe("p4");
    expect(ids(near?.more)).toEqual(["p4", "p5", "p6", "p7"]);
  });

  it("fills up with the nearest pieces before it at the end of the list", () => {
    const near = pickNeighbors(pieces(0, 10), "p8", 4);
    expect(ids(near?.more)).toEqual(["p9", "p7", "p6", "p5"]);
    expect(pickNeighbors(pieces(0, 10), "p9", 1)?.next).toBeNull();
  });

  it("finds nothing for a piece that is not in the list", () => {
    expect(pickNeighbors(pieces(0, 3), "other", 4)).toBeNull();
  });
});

describe("neighborsInPages", () => {
  it("asks for one page when it holds all neighbors", async () => {
    const load = pages(60, 24);
    const near = await neighborsInPages(load, "p30", 4, 1);
    expect(load.mock.calls).toEqual([[1]]);
    expect(near?.previous?.id).toBe("p29");
  });

  it("goes on across the edges of a page", async () => {
    const first = await neighborsInPages(pages(60, 24), "p24", 4, 1);
    expect(first?.previous?.id).toBe("p23");
    const last = await neighborsInPages(pages(60, 24), "p23", 4);
    expect(last?.next?.id).toBe("p24");
    expect(ids(last?.more)).toEqual(["p24", "p25", "p26", "p27"]);
  });

  it("looks in the other pages when the guess is wrong", async () => {
    const near = await neighborsInPages(pages(60, 24), "p50", 4);
    expect(near?.next?.id).toBe("p51");
    expect(await neighborsInPages(pages(60, 24), "other", 4)).toBeNull();
  });
});
