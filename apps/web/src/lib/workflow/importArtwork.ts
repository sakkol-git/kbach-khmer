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
import type { ImportResult } from "kbach-khmer-svg-import";
import type { ServerConversion } from "../api/client";
import type { Artwork, AssetFields } from "./model";

/** Canonical comparison of two drawings (same area, same shapes in the same order). */
export function sameDrawing(a: Drawing, b: Drawing): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Why the server's conversion differs from the browser's preview, or `null`
 * when they agree. The server's result is the one that counts.
 */
export function conversionDisagreement(
  local: ImportResult,
  server: ServerConversion,
): string | null {
  if (local.ok && !server.ok) {
    return "The API refused a file that the preview accepted. Its findings are listed below; the API's result is the one that counts.";
  }
  if (!local.ok && server.ok) {
    return "The API accepted a file that the preview refused. The API's conversion is used.";
  }
  if (local.ok && server.ok) {
    if (local.artwork.kind !== server.artwork.kind) {
      return "The API converted the file as a different asset type than the preview.";
    }
    if (!sameDrawing(local.artwork.drawing, server.artwork.drawing)) {
      return "The API's converted shapes differ from the preview. The preview now shows the API's shapes, which are the ones saved.";
    }
    if (local.artwork.color.toLowerCase() !== server.color.toLowerCase()) {
      return `The API found the color ${server.color}, the preview ${local.artwork.color}. The API's color is used.`;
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
