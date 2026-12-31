import { describe, expect, it } from "vitest";
import { DEFAULT_COLOR } from "./artwork";
import { LOADERS, loaderFile, loaderSamples } from "./loaders";

describe("loaders", () => {
  it("pairs every record with its own definition", () => {
    expect(LOADERS.length).toBeGreaterThan(0);
    for (const { record, asset } of LOADERS) {
      expect(asset.id).toBe(record.id);
      expect(asset.review.status).toBe("not-reviewed");
      expect(record.progress).toBe(asset.parts.some(({ step }) => step));
    }
  });

  it("gives each loader as a file that moves", () => {
    expect(loaderFile("naga-loader.svg")).toContain("@keyframes kbach-trail");
    expect(loaderFile("naga-loader.svg")).toContain(`fill="${DEFAULT_COLOR}"`);
    expect(loaderFile("naga-loader.png")).toBeNull();
    expect(loaderFile("missing.svg")).toBeNull();
  });

  it("gives samples for the live examples, and stops at a wrong id", () => {
    expect(loaderSamples("krama-loader")[0]).toMatchObject({
      kind: "loader",
      exportName: "kramaLoader",
      importPath: "kbach-khmer/loaders/krama-loader",
    });
    expect(() => loaderSamples("missing")).toThrow("no loader missing");
  });
});
