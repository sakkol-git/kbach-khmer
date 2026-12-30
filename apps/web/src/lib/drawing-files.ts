/**
 * A piece's drawings as SVG files, for pages that show many pieces. Browsers
 * and the hosting network keep them, so a page carries only their addresses.
 */
import {
  KbachKhmerError,
  exportBorderSvg,
  exportPatternSvg,
  renderBorder,
  renderIcon,
  renderLoader,
  renderPattern,
  type HorizontalBorderAsset,
  type RepeatingPatternAsset,
} from "kbach-khmer";
import { DEFAULT_COLOR, WALL_HEIGHT, entryDrawing, entryRepeat } from "./artwork";
import type { CatalogEntry } from "./catalog";
import { lineDrawingSvg } from "./drawing-view";
import { stillLoader } from "./loader-art";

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

/** An area of 600 by 210 px, or one repeat when the pattern is too detailed for that. */
function previewArea(asset: RepeatingPatternAsset): string {
  try {
    return exportPatternSvg(asset, { color: DEFAULT_COLOR, width: 600, height: 210 }).svg;
  } catch (error) {
    if (!(error instanceof KbachKhmerError && error.code === "EXPORT_TOO_LARGE")) throw error;
    return renderPattern(asset, { color: DEFAULT_COLOR }).tileSvg;
  }
}

function finished(entry: CatalogEntry): string {
  if (entry.kind === "loader") return stillLoader(entry.asset);
  if (entry.kind === "pattern") return renderPattern(entry.asset).tileSvg;
  return entry.kind === "icon" ? renderIcon(entry.asset).svg : renderBorder(entry.asset).tileSvg;
}

function preview(entry: CatalogEntry): string {
  const color = { color: DEFAULT_COLOR };
  if (entry.kind === "loader") return renderLoader(entry.asset, color).svg;
  if (entry.kind === "pattern") return previewArea(entry.asset);
  return entry.kind === "icon" ? renderIcon(entry.asset, color).svg : previewStrip(entry.asset);
}

const FILES = {
  /** The finished drawing. A border or pattern is one repeat unit; a loader stands still. */
  "drawing.svg": finished,
  /** How it is drawn, in black for use as a mask. */
  "lines.svg": (entry: CatalogEntry) =>
    lineDrawingSvg(entryDrawing(entry), { repeat: entryRepeat(entry), height: WALL_HEIGHT }),
  /** What the quick preview shows and copies. A loader moves. */
  "preview.svg": preview,
} as const;

export const DRAWING_FILES = Object.keys(FILES) as (keyof typeof FILES)[];

/** One of a piece's files, or `null` for any other name. */
export function drawingFile(entry: CatalogEntry, name: string): string | null {
  const file = DRAWING_FILES.find((known) => known === name);
  return file ? FILES[file](entry) : null;
}
