import { readFileSync } from "node:fs";
import { importSvg } from "kbach-khmer-svg-import";
import { describe, expect, it } from "vitest";
import { decodeArtwork, type ServerConversion } from "../api/client";
import { conversionDisagreement, sameFields, withServerArtwork } from "./importArtwork";
import { EMPTY_FIELDS } from "./model";

const recorded = JSON.parse(
  readFileSync(new URL("../api/recorded/conversion.json", import.meta.url), "utf8"),
) as { artwork: unknown; color: string };
const serverArtwork = decodeArtwork(recorded.artwork);
if (!serverArtwork) throw new Error("recorded conversion has no artwork");
const server: ServerConversion = {
  ok: true,
  artwork: serverArtwork,
  color: recorded.color,
  notes: [],
};
const bytes = new Uint8Array(
  readFileSync(
    new URL("../../../../../packages/svg-import/samples/icon-supported.svg", import.meta.url),
  ),
);

describe("conversionDisagreement", () => {
  it("is silent when the preview and the API agree", () => {
    expect(conversionDisagreement(importSvg(bytes, { kind: "icon" }), server)).toBeNull();
  });

  it("reports a file the API refused after the preview accepted it", () => {
    const refused: ServerConversion = {
      ok: false,
      issues: [{ code: "x", message: "Refused." }],
      notes: [],
    };
    expect(conversionDisagreement(importSvg(bytes, { kind: "icon" }), refused)).toEqual({
      key: "refused",
    });
  });

  it("reports different shapes, with the API's result counting", () => {
    const local = importSvg(bytes, { kind: "icon" });
    const moved: ServerConversion = {
      ...server,
      artwork: {
        ...serverArtwork,
        drawing: { ...serverArtwork.drawing, shapes: serverArtwork.drawing.shapes.slice(1) },
      },
    };
    expect(conversionDisagreement(local, moved)).toEqual({ key: "shapes" });
  });
});

describe("sameFields", () => {
  const { source } = serverArtwork.origin;
  const typed = { ...EMPTY_FIELDS, nameEn: "Gate", artwork: serverArtwork };

  it("does not take the server's key order or rounded import time for an edit", () => {
    const reversed = (value: object) => Object.fromEntries(Object.entries(value).reverse());
    const origin = {
      ...serverArtwork.origin,
      source: reversed({ ...source, importedAt: "2026-01-01T00:00:00.123Z" }),
    };
    const artwork = reversed({ ...serverArtwork, origin }) as unknown as typeof serverArtwork;
    expect(sameFields(typed, { ...typed, artwork })).toBe(true);
  });

  it("sees a changed name, color or file", () => {
    expect(sameFields(typed, { ...typed, nameEn: "Lamp" })).toBe(false);
    expect(sameFields(typed, { ...typed, color: "#123456" })).toBe(false);
    expect(sameFields(typed, { ...typed, artwork: null })).toBe(false);
    const other = { ...serverArtwork.origin, source: { ...source, sha256: "0".repeat(64) } };
    expect(sameFields(typed, { ...typed, artwork: { ...serverArtwork, origin: other } })).toBe(
      false,
    );
  });
});

describe("withServerArtwork", () => {
  it("replaces only the artwork and default color", () => {
    const fields = { ...EMPTY_FIELDS, nameEn: "Gate", summary: "Kept." };
    expect(withServerArtwork(fields, serverArtwork, "#8B5E34")).toEqual({
      ...fields,
      artwork: serverArtwork,
      color: "#8b5e34",
    });
  });
});
