/**
 * Showing one asset's artwork at sizes other than its export size: the large
 * catalog and asset-page previews, and the layout examples.
 */
import type { CSSProperties } from "react";
import { isHexColor, renderBorder, renderDrawing, renderIcon, type Drawing } from "kbach-khmer";
import { isPackageStudy, type BorderEntry, type CatalogEntry, type IconEntry } from "./catalog";
import { lineDrawing } from "./drawing-view";
import { loaderDrawing } from "./loader-art";

/** Relative luminance (WCAG) of a `#rrggbb` color, from 0 to 1. */
export function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Green: the color artwork starts in on every page where a visitor can change
 * it. Each asset keeps its own default in the package.
 */
export const DEFAULT_COLOR = "#326453";

/** Black or white, whichever reads better on `ground` (always at least 4.5:1). */
export function inkOn(ground: string): "#000000" | "#ffffff" {
  return luminance(ground) > 0.179 ? "#000000" : "#ffffff";
}

/**
 * The theme a preview must use for artwork of this color to stay visible, or
 * `undefined` when it can follow the page. Very dark artwork would vanish on
 * the dark theme's canvas, and very light artwork on the light one.
 */
export function stageTheme(color: string): "light" | "dark" | undefined {
  const value = luminance(color);
  if (value < 0.093) return "light";
  if (value > 0.445) return "dark";
  return undefined;
}

/**
 * Browsers sample a scaled tile as if it also repeated vertically, so at a
 * browser zoom like 90%, or in print, its lower edge can show as a faint line
 * above it. Half a pixel off the top hides that line. Borders drawn with the
 * package's own CSS values do not need this.
 */
export const TILE_EDGE: CSSProperties = { clipPath: "inset(0.5px 0 0)" };

/**
 * CSS image of one repeat tile, or of the whole icon. Vector, so any size is
 * sharp. It is the drawing alone, without the space below the package's
 * `backgroundImage`, so it can fill a box of any height.
 */
export function artworkImage(entry: BorderEntry | IconEntry, color?: string): string {
  const options = color === undefined ? {} : { color };
  return entry.kind === "icon"
    ? renderIcon(entry.asset, options).dataUrl
    : `url("data:image/svg+xml,${encodeURIComponent(renderBorder(entry.asset, options).tileSvg)}")`;
}

/**
 * A border repeated along its box at the box's own height. The library limits
 * `motifSize`; this is for display only and never feeds code or downloads.
 */
export function borderFill(entry: BorderEntry, color: string): CSSProperties {
  return {
    backgroundImage: artworkImage(entry, color),
    backgroundRepeat: "repeat-x",
    backgroundPosition: "center top",
    backgroundSize: "auto 100%",
  };
}

/** Any drawing at the height of its box, repeated along it or once. For Studio, before publication. */
export function drawingFill(drawing: Drawing, repeats: boolean, color: string): CSSProperties {
  const { dataUrl } = renderDrawing(drawing, { color: isHexColor(color) ? color : "#000000" });
  return {
    backgroundImage: dataUrl,
    backgroundRepeat: repeats ? "repeat-x" : "no-repeat",
    backgroundPosition: repeats ? "center top" : "center",
    backgroundSize: repeats ? "auto 100%" : "contain",
  };
}

/** An icon that fills its box. */
export function iconFill(entry: IconEntry, color: string): CSSProperties {
  return {
    backgroundImage: artworkImage(entry, color),
    backgroundRepeat: "no-repeat",
    backgroundPosition: "center",
    backgroundSize: "contain",
  };
}

/** How a mask sits in its box, for an element whose mask image a style sheet sets. */
export function maskLayout(repeats: boolean): CSSProperties {
  const size = repeats ? "auto 100%" : "contain";
  const repeat = repeats ? "repeat-x" : "no-repeat";
  return {
    backgroundColor: "currentColor",
    maskSize: size,
    WebkitMaskSize: size,
    maskRepeat: repeat,
    WebkitMaskRepeat: repeat,
    maskPosition: "center",
    WebkitMaskPosition: "center",
  };
}

/** The mask of an element inside one that has `wallImages`, without sending its image again. */
export function inheritedMask(repeats: boolean): CSSProperties {
  return { ...maskLayout(repeats), maskImage: "var(--art)", WebkitMaskImage: "var(--art)" };
}

/** An image as a mask over the text color. The page holds the image once, in `--art`. */
function mask(image: string, repeats: boolean): CSSProperties {
  return { "--art": image, ...inheritedMask(repeats) } as CSSProperties;
}

/** About how tall artwork is drawn on the wall, which sets the line width of its drawing. */
export const WALL_HEIGHT = 120;

/** The address of one of a piece's files, listed in `drawing-files.ts`. */
export function pieceFile(entry: CatalogEntry, file: string): string {
  const folder = isPackageStudy(entry)
    ? `/docs/studies/${entry.id}`
    : `/catalog/drawings/${entry.id}/${encodeURIComponent(entry.publication?.revision ?? "")}`;
  return `${folder}/${file}`;
}

/**
 * A wall piece's images, for the elements inside it: the finished drawing for
 * `inheritedMask`, and its lines, which globals.css shows as `.piece-drawing`.
 * A loader also has its moving picture, for `.piece-moving`.
 */
export function wallImages(entry: CatalogEntry): CSSProperties {
  return {
    "--art": `url("${pieceFile(entry, "drawing.svg")}")`,
    "--lines": `url("${pieceFile(entry, "lines.svg")}")`,
    ...(entry.kind === "loader" ? { "--moving": `url("${pieceFile(entry, "preview.svg")}")` } : {}),
  } as CSSProperties;
}

/** The geometry of an entry, whatever its kind. */
export function entryDrawing({ asset }: CatalogEntry): Drawing {
  if (asset.kind === "loader") return loaderDrawing(asset);
  return asset.kind === "icon"
    ? { width: asset.grid, height: asset.grid, shapes: asset.shapes }
    : { ...asset.repeatUnit, shapes: asset.shapes };
}

/**
 * How an entry is drawn, as a mask that lines up with the finished artwork. The box needs
 * the class `line-art`, which adds room for lines on the artwork's edge.
 */
export function lineMask(entry: CatalogEntry, height: number): CSSProperties {
  const repeats = entry.kind === "border";
  return mask(lineDrawing(entryDrawing(entry), { repeats, height }), repeats);
}

/**
 * The colors of an area filled with `color`. Everything on it is black or
 * white, whichever reads better; use it with the class `art-flood`.
 */
export function floodStyle(color: string): CSSProperties {
  const ink = inkOn(color);
  return {
    "--flood": color,
    "--flood-ink": ink,
    "--flood-away": ink === "#000000" ? "#ffffff" : "#000000",
  } as CSSProperties;
}
