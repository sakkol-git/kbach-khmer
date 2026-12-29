import { describe, expect, it } from "vitest";
import { hasPackageExport, isCulturallyReviewed, isPackageStudy } from "./catalog";
import { wallImages } from "./artwork";
import { STUDIES } from "./studies";
import { homeBorder, homeCollection, liveSamples, studyEntry } from "./study-entries";

describe("studies as catalog entries", () => {
  it("covers every study, with its import path and without a cultural review", () => {
    for (const { record } of STUDIES) {
      const entry = studyEntry(record.id);
      if (!entry) throw new Error(`No entry for ${record.id}`);
      expect(entry.importPath).toBe(`kbach-khmer/studies/${record.id}`);
      expect(hasPackageExport(entry) && isPackageStudy(entry)).toBe(true);
      expect(isCulturallyReviewed(entry)).toBe(false);
    }
    expect(studyEntry("missing")).toBeNull();
  });

  it("shows only package studies on the homepage, each once", () => {
    const pieces = [homeBorder(), ...homeCollection()];
    expect(pieces.every(isPackageStudy)).toBe(true);
    expect(wallImages(homeBorder())).toMatchObject({
      "--art": 'url("/docs/studies/kbach-angkor-border/drawing.svg")',
    });
    expect(new Set(pieces.map(({ id }) => id)).size).toBe(pieces.length);
  });

  it("gives a live example what it draws and refuses an unknown study", () => {
    const [sample] = liveSamples("lotus-bud");
    expect(sample).toMatchObject({ kind: "icon", exportName: "lotusBud" });
    expect(sample).not.toHaveProperty("source");
    expect(() => liveSamples("missing")).toThrow("no study missing");
  });
});
