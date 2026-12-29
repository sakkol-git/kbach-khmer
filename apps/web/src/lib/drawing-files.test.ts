import { describe, expect, it } from "vitest";
import { DEFAULT_COLOR, pieceFile, wallImages } from "./artwork";
import { findEntry, type CatalogEntry } from "./catalog";
import { DRAWING_FILES, drawingFile } from "./drawing-files";
import { studyEntry } from "./study-entries";

function entry(found: CatalogEntry | null | undefined): CatalogEntry {
  if (!found) throw new Error("Missing entry");
  return found;
}

describe("drawing files", () => {
  it("makes every file of a border and an icon, and nothing else", () => {
    for (const piece of [entry(findEntry("dev-curved-border")), entry(findEntry("dev-book"))]) {
      for (const file of DRAWING_FILES) expect(drawingFile(piece, file)).toMatch(/^<svg /);
      expect(drawingFile(piece, "source.svg")).toBeNull();
      expect(drawingFile(piece, "toString")).toBeNull();
    }
  });

  it("previews a border as a strip", () => {
    const strip = drawingFile(entry(studyEntry("phni-tes-border")), "preview.svg");
    expect(strip).toContain('width="600"');
  });

  it("previews every piece in the website's default color", () => {
    for (const piece of [entry(findEntry("dev-curved-border")), entry(findEntry("dev-book"))]) {
      expect(drawingFile(piece, "preview.svg")).toContain(DEFAULT_COLOR);
    }
  });

  it("puts the revision in a published piece's address, so a new one is never mistaken", () => {
    const study = entry(studyEntry("romduol"));
    expect(pieceFile(study, "drawing.svg")).toBe("/docs/studies/romduol/drawing.svg");
    const published = {
      ...study,
      id: "romduol",
      importPath: null,
      publication: { revision: "r2" },
    } as unknown as CatalogEntry;
    expect(wallImages(published)).toEqual({
      "--art": 'url("/catalog/drawings/romduol/r2/drawing.svg")',
      "--lines": 'url("/catalog/drawings/romduol/r2/lines.svg")',
    });
  });
});
