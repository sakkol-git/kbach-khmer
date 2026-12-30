import { afterEach, describe, expect, it, vi } from "vitest";
import { displayName, isAiStudy, plainName, type CatalogEntry } from "./catalog";
import { homeCollection } from "./study-entries";

const [study] = homeCollection();
if (!study) throw new Error("study missing");

/** A piece as the catalog server publishes it. */
function published(change: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    ...study,
    nameEn: "Algae border (study)",
    creator: "Claude (AI), for the KhmerCanvas project",
    importPath: null,
    exportName: null,
    ...change,
  } as CatalogEntry;
}
const reviewed = { publication: { culturallyReviewedOn: "2026-12-29" } } as Partial<CatalogEntry>;

/** The module as a site with, or without, demo mode loads it. */
async function notice(demo: boolean, entries: readonly CatalogEntry[]) {
  vi.resetModules();
  vi.doMock("./api/config", () => ({ DEMO_SITE: demo }));
  return (await import("./catalog")).shareStudyNotice(entries);
}
afterEach(() => vi.doUnmock("./api/config"));

describe("study mark", () => {
  it("leaves the mark out of a name, and only the mark", () => {
    expect(plainName("Algae border (study)")).toBe("Algae border");
    expect(plainName("Study table")).toBe("Study table");
    expect(displayName(published({ nameKm: null }), "km")).toEqual({
      name: "Algae border",
      lang: "en",
    });
  });

  it("calls a piece AI-drawn only when its record says so", () => {
    expect(isAiStudy(study)).toBe(true);
    expect(isAiStudy(published())).toBe(true);
    expect(isAiStudy(published({ creator: "A Khmer artist" }))).toBe(false);
    expect(isAiStudy(published({ nameEn: "Algae border" }))).toBe(false);
  });
});

describe("one notice for a page", () => {
  it("speaks for unreviewed AI-drawn studies", async () => {
    expect(await notice(false, [study, published()])).toBe(true);
    expect(await notice(true, [published(reviewed)])).toBe(true);
  });

  it("stops as soon as one piece is something else", async () => {
    expect(await notice(false, [published(), published(reviewed)])).toBe(false);
    expect(await notice(true, [published(), published({ creator: "A Khmer artist" })])).toBe(false);
    expect(await notice(true, [])).toBe(false);
  });
});
