/**
 * A piece's drawings as SVG files, for pages that show many pieces. Browsers
 * and the hosting network keep them, so a page carries only their addresses.
 */
import {
  KbachKhmerError,
  exportBorderSvg,
  renderBorder,
  renderIcon,
  type HorizontalBorderAsset,
} from "kbach-khmer";
import { DEFAULT_COLOR, WALL_HEIGHT, entryDrawing } from "./artwork";
import type { CatalogEntry } from "./catalog";
import { lineDrawingSvg } from "./drawing-view";

/** A 600 px strip, or one repeat when the motif is too detailed for that. */
function previewStrip(asset: HorizontalBorderAsset): string {
  try {
    return exportBorderSvg(asset, { color: DEFAULT_COLOR, width: 600 }).svg;
  } catch (error) {
    if (!(error instanceof KbachKhmerError && error.code === "EXPORT_TOO_LARGE")) throw error;
    return exportBorderSvg(asset, {
      color: DEFAULT_COLOR,
      width: Math.ceil(asset.motifSize.default),
    }).svg;
  }
}

const FILES = {
  /** The finished drawing. A border is one repeat unit. */
  "drawing.svg": (entry: CatalogEntry) =>
    entry.kind === "icon" ? renderIcon(entry.asset).svg : renderBorder(entry.asset).tileSvg,
  /** How it is drawn, in black for use as a mask. */
  "lines.svg": (entry: CatalogEntry) =>
    lineDrawingSvg(entryDrawing(entry), { repeats: entry.kind === "border", height: WALL_HEIGHT }),
  /** What the quick preview shows and copies. */
  "preview.svg": (entry: CatalogEntry) =>
    entry.kind === "icon"
      ? renderIcon(entry.asset, { color: DEFAULT_COLOR }).svg
      : previewStrip(entry.asset),
} as const;

export const DRAWING_FILES = Object.keys(FILES) as (keyof typeof FILES)[];

/** One of a piece's files, or `null` for any other name. */
export function drawingFile(entry: CatalogEntry, name: string): string | null {
  const file = DRAWING_FILES.find((known) => known === name);
  return file ? FILES[file](entry) : null;
}
