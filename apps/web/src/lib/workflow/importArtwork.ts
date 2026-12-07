/**
 * Turns an importer result into draft artwork. Pure, so the rule "a failed
 * replacement changes nothing" is testable without a browser.
 */
import { CONVERTER_ID, type ImportResult } from "kbach-khmer-svg-import";
import type { Artwork, AssetFields } from "./model";

export interface ImportedFile {
  readonly fileName: string;
  readonly sha256: string;
  readonly byteLength: number;
}

/** Artwork with its source-evidence reference, for a successful conversion. */
export function artworkFromImport(
  result: Extract<ImportResult, { ok: true }>,
  file: ImportedFile,
  now: string,
): Artwork {
  const vb = result.details.viewBox!;
  return {
    kind: result.artwork.kind,
    drawing: result.artwork.drawing,
    origin: {
      type: "svg-import",
      source: {
        fileName: file.fileName.slice(0, 200),
        sha256: file.sha256,
        byteLength: file.byteLength,
        mediaType: "image/svg+xml",
        converter: CONVERTER_ID,
        viewBox: `${vb.minX} ${vb.minY} ${vb.width} ${vb.height}`,
        importedAt: now,
        notes: result.notes.map((note) => note.message),
      },
    },
  };
}

/**
 * The draft fields after an import attempt. A successful conversion replaces
 * the artwork and sets the default color to the file's color; a failed one
 * returns the very same fields object, so names, metadata and any earlier
 * valid artwork stay exactly as they were.
 */
export function applyImport(
  fields: AssetFields,
  result: ImportResult,
  file: ImportedFile,
  now: string,
): AssetFields {
  if (!result.ok) return fields;
  return { ...fields, artwork: artworkFromImport(result, file, now), color: result.artwork.color };
}
