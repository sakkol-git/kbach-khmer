import { renderDrawing } from "kbach-khmer";
import { describe, expect, it } from "vitest";
import { DOCS_PAGES } from "../app/docs/pages";
import {
  STUDIES,
  STUDY_FAMILIES,
  findStudy,
  packageExportFromSource,
  studyFromSource,
} from "./studies";

describe("studies", () => {
  it("pairs every record with its own drawing", () => {
    expect(STUDIES).toHaveLength(128);
    for (const { record, asset, drawing } of STUDIES) {
      expect(asset.id).toBe(record.id);
      expect(asset.review.status).toBe("not-reviewed");
      expect(renderDrawing(drawing, { color: record.color }).svg).toContain("<path");
    }
  });

  it("lists every family in the contents rail, with every study in one family", () => {
    const page = DOCS_PAGES.find(({ href }) => href === "/docs/studies");
    expect(page?.sections).toEqual(STUDY_FAMILIES.map(({ id, title }) => ({ id, name: title })));
    expect(STUDY_FAMILIES.flatMap(({ studies }) => studies)).toHaveLength(STUDIES.length);
  });

  it("finds a study by its id", () => {
    expect(findStudy("naga-head")?.record.nameEn).toBe("Naga head");
    expect(findStudy("missing")).toBeUndefined();
  });

  it("finds a study only by its exact source file", () => {
    const [first] = STUDIES;
    expect(studyFromSource(first?.record.sourceSha256)?.id).toBe(first?.record.id);
    expect(studyFromSource("0".repeat(64))).toBeNull();
    expect(studyFromSource(undefined)).toBeNull();
  });
});

describe("package export of a published piece", () => {
  it("is the study made from the same file, and nothing for another file", () => {
    for (const { record } of STUDIES) {
      expect(packageExportFromSource(record.sourceSha256)).toEqual({
        importPath: record.importPath,
        exportName: record.exportName,
      });
    }
    expect(packageExportFromSource("0".repeat(64))).toBeNull();
    expect(packageExportFromSource(undefined)).toBeNull();
  });
});
