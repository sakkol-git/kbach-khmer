/**
 * Combining the browser's immediate SVG check with the API's conversion.
 *
 * The browser runs the importer first for instant feedback and a preview.
 * The file is then uploaded and converted again by the API, and only the
 * server's artwork (with its stored-file reference) is ever saved. Pure, so
 * the rules "a failed replacement changes nothing" and "disagreements are
 * reported" are testable without a browser.
 */
import type { Drawing } from "kbach-khmer";
import { IMPORT_LIMITS, type ImportResult } from "kbach-khmer-svg-import";
import type { ServerConversion } from "../api/client";
import type { Artwork, AssetFields } from "./model";

/** Canonical comparison of two drawings (same area, same shapes in the same order). */
export function sameDrawing(a: Drawing, b: Drawing): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** JSON with every object's keys in one order, whichever program wrote it. */
function ordered(value: unknown): string {
  return JSON.stringify(value, (_, part: unknown) =>
    part !== null && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  );
}

/**
 * Whether two versions of a draft say the same. A saved artwork comes back with its keys in another
 * order and its import time rounded, which is not an edit.
 */
export function sameFields(a: AssetFields, b: AssetFields): boolean {
  const content = ({ artwork, ...fields }: AssetFields) => {
    if (!artwork) return ordered({ ...fields, artwork });
    const source = { ...artwork.origin.source, importedAt: null };
    return ordered({ ...fields, artwork: { ...artwork, origin: { ...artwork.origin, source } } });
  };
  return content(a) === content(b);
}

/** The importer's answer for a file that is too large to read into the page. */
export function fileTooLarge(byteLength: number): ImportResult {
  return {
    ok: false,
    issues: [
      {
        code: "FILE_TOO_LARGE",
        message: `The file is ${Math.ceil(byteLength / 1024)} KB; the limit is ${IMPORT_LIMITS.maxBytes / 1024} KB.`,
        fix: "Export without embedded previews or editor data (for example “Plain SVG” or “Optimized SVG”), or simplify the drawing.",
      },
    ],
    notes: [],
    details: { viewBox: null, colors: [], byteLength },
  };
}

/** How the two conversions differ. The text is `designer.import.disagree.<key>`. */
export type Disagreement =
  | { readonly key: "refused" | "accepted" | "kind" | "shapes" | "movement" }
  | { readonly key: "color"; readonly server: string; readonly local: string };

/**
 * Why the server's conversion differs from the browser's preview, or `null`
 * when they agree. The server's result is the one that counts.
 */
export function conversionDisagreement(
  local: ImportResult,
  server: ServerConversion,
): Disagreement | null {
  if (local.ok && !server.ok) {
    return { key: "refused" };
  }
  if (!local.ok && server.ok) {
    return { key: "accepted" };
  }
  if (local.ok && server.ok) {
    if (local.artwork.kind !== server.artwork.kind) {
      return { key: "kind" };
    }
    if (!sameDrawing(local.artwork.drawing, server.artwork.drawing)) {
      return { key: "shapes" };
    }
    if (ordered(local.artwork.movement) !== ordered(server.artwork.movement)) {
      return { key: "movement" };
    }
    if (local.artwork.color.toLowerCase() !== server.color.toLowerCase()) {
      return { key: "color", server: server.color, local: local.artwork.color };
    }
  }
  return null;
}

/**
 * The draft fields after a successful server conversion: the artwork is
 * replaced by the server's and the default color set to the file's color.
 * Everything else (names, metadata) is kept.
 */
export function withServerArtwork(
  fields: AssetFields,
  artwork: Artwork,
  color: string,
): AssetFields {
  return { ...fields, artwork, color: color.toLowerCase() };
}
