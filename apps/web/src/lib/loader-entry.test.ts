/** Loaders in the catalog: decoding, pictures, files, links and code. */
import { readFileSync } from "node:fs";
import { renderDrawing, renderLoader } from "kbach-khmer";
import { importSvg } from "kbach-khmer-svg-import";
import { describe, expect, it } from "vitest";
import { decodeArtwork, type ServerConversion } from "./api/client";
import { publicEntry } from "./api/public";
import { DEFAULT_COLOR, wallImages } from "./artwork";
import type { LoaderEntry } from "./catalog";
import { DRAWING_FILES, drawingFile } from "./drawing-files";
import { loaderDrawing, loaderWidths, stillLoader } from "./loader-art";
import { LOADERS, packageLoaderFromSource } from "./loaders";
import { durationFromParams, sizeFromParams } from "./playground-link";
import { loaderHtmlSnippet, loaderJavascriptSnippet, serverLoaderSnippet } from "./snippets";
import { conversionDisagreement } from "./workflow/importArtwork";
import { suggestId } from "./workflow/model";

const recorded = JSON.parse(
  readFileSync(new URL("./api/recorded/public-asset.json", import.meta.url), "utf8"),
) as Record<string, unknown>;

function published(id: string): LoaderEntry {
  const loader = LOADERS.find(({ asset }) => asset.id === id);
  if (!loader) throw new Error(`${id} missing`);
  const entry = publicEntry({
    ...recorded,
    id,
    kind: "loader",
    purpose: null,
    asset: loader.asset,
  });
  if (entry.kind !== "loader") throw new Error("not a loader");
  return entry;
}
const vine = published("vine-loader");
const krama = published("krama-loader");

describe("a published loader", () => {
  it("becomes a catalog entry, and only with a definition the library accepts", () => {
    expect(vine).toMatchObject({ kind: "loader", category: "loader", id: "vine-loader" });
    const broken = { ...vine.asset, parts: [] };
    expect(() =>
      publicEntry({ ...recorded, id: vine.id, kind: "loader", asset: broken }),
    ).toThrow();
  });

  it("has every file of a piece: a still one for the wall at rest, a moving one to show", () => {
    for (const file of DRAWING_FILES) expect(drawingFile(vine, file)).toMatch(/^<svg /);
    expect(drawingFile(vine, "drawing.svg")).not.toMatch(/animation|<style/);
    expect(drawingFile(vine, "preview.svg")).toMatch(/animation/);
    expect(drawingFile(vine, "preview.svg")).toContain(DEFAULT_COLOR);
    expect(wallImages(vine)).toMatchObject({
      "--moving": expect.stringContaining("/preview.svg") as unknown,
    });
  });

  it("is found in the package by its source file", () => {
    const [first] = LOADERS;
    expect(packageLoaderFromSource(first?.record.sourceSha256)?.id).toBe(first?.asset.id);
    expect(packageLoaderFromSource("0".repeat(64))).toBeNull();
  });

  it("takes any whole width in its range from a link", () => {
    const { size } = vine.asset;
    const from = (width: number | string) =>
      sizeFromParams(new URLSearchParams(`size=${width}`), vine);
    expect(from(size.min)).toBe(size.min);
    expect(from(size.default + 1)).toBe(size.default + 1);
    for (const bad of [size.max + 1, size.default + 0.5, "x"]) expect(from(bad)).toBe(size.default);
  });

  it("takes any cycle in its range from a link", () => {
    const { duration } = vine.asset;
    const from = (value: number | string) =>
      durationFromParams(new URLSearchParams(`duration=${value}`), duration);
    expect(from(duration.max)).toBe(duration.max);
    for (const bad of [duration.max + 50, duration.min - 1, "x", ""]) {
      expect(from(bad)).toBe(duration.default);
    }
  });

  it("gets code with the chosen settings, for the package and for the server", () => {
    const settings = { size: 200, color: "#123abc", duration: 1500, value: undefined };
    const entry = {
      ...vine,
      importPath: "kbach-khmer/loaders/vine-loader",
      exportName: "vineLoader",
    };
    const code = loaderJavascriptSnippet(entry, settings);
    expect(code).toContain(`import { vineLoader } from "kbach-khmer/loaders/vine-loader";`);
    expect(code).toContain("duration: 1500");
    const url = "https://api.example/api/public/assets/vine-loader";
    const progress = serverLoaderSnippet(url, { ...settings, value: 40 });
    expect(progress).toContain(`await fetch("${url}")`);
    expect(progress).toContain("value: 40");
    expect(progress).not.toContain("duration");
    expect(loaderHtmlSnippet("vine.svg", 200, 43.5)).toContain('width="200" height="44" alt=""');
  });
});

describe("loader pictures", () => {
  it.each(LOADERS.map(({ asset }) => [asset.id, asset] as const))(
    "%s stands still without losing a shape",
    (_, asset) => {
      const moving = renderLoader(asset).svg;
      const still = stillLoader(asset);
      const paths = (svg: string) => svg.match(/ d="[^"]*"/g);
      expect(paths(still)).toEqual(paths(moving));
      expect(still).not.toMatch(/<style|style=|animation/);
      // The line drawing shows a valid drawing of the same area.
      const drawing = loaderDrawing(asset);
      expect(() => renderDrawing(drawing, { color: "#000000", width: 100 })).not.toThrow();
      expect(loaderWidths(asset)).toContain(asset.size.default);
    },
  );

  it("draws every repeat of a part that runs along", () => {
    const shapes = vine.asset.parts.flatMap((part) => part.shapes);
    expect(loaderDrawing(vine.asset).shapes.length).toBeGreaterThan(shapes.length);
    expect(loaderDrawing(krama.asset).shapes.length).toBeGreaterThanOrEqual(1);
  });
});

describe("a loader in Studio", () => {
  const file = readFileSync(new URL("../../public/samples/sample-loader.svg", import.meta.url));
  const local = importSvg(new Uint8Array(file), { kind: "loader" });
  if (!local.ok) throw new Error("The sample loader does not import.");
  const origin = (recorded.source ?? {}) as object;
  const artwork = (movement: unknown) => ({
    kind: "loader",
    drawing: local.artwork.drawing,
    movement,
    origin: {
      type: "svg-import",
      source: {
        fileName: "sample-loader.svg",
        sha256: "0".repeat(64),
        byteLength: file.byteLength,
        mediaType: "image/svg+xml",
        converter: "kbach-khmer-svg-import/4",
        viewBox: "0 0 96 32",
        importedAt: "2026-01-01T00:00:00Z",
        notes: [],
        ...origin,
      },
    },
  });
  const server = (movement: unknown): ServerConversion => ({
    ok: true,
    artwork: decodeArtwork(artwork(movement))!,
    color: local.artwork.color,
    notes: [],
  });

  it("reads the movement, and refuses one that does not fit the drawing", () => {
    const { movement } = local.artwork;
    expect(decodeArtwork(artwork(movement))?.movement).toEqual(movement);
    expect(() => decodeArtwork(artwork(undefined))).toThrow();
    expect(() =>
      decodeArtwork(artwork({ ...movement!, parts: movement!.parts.slice(1) })),
    ).toThrow();
  });

  it("compares the movement whatever order its keys are in", () => {
    const { duration, parts } = local.artwork.movement!;
    const turned = parts.map(({ name, shapes, step, motions }) => ({
      motions: motions.map((motion) => Object.fromEntries(Object.entries(motion).reverse())),
      step,
      shapes,
      name,
    }));
    expect(conversionDisagreement(local, server({ parts: turned, duration }))).toBeNull();
    const faster = { ...duration, default: duration.default - 100 };
    expect(conversionDisagreement(local, server({ parts, duration: faster }))).toEqual({
      key: "movement",
    });
  });

  it("gets an ID that says what it is", () => {
    expect(suggestId("Lotus", "loader")).toBe("lotus-loader");
    expect(suggestId("Lotus loader", "loader")).toBe("lotus-loader");
  });
});
