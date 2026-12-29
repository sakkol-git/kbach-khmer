/**
 * Showing one asset's artwork at sizes other than its export size: the large
 * catalog and asset-page previews, and the layout examples.
 */
import type { CSSProperties } from "react";
import { renderBorder, renderIcon } from "kbach-khmer";
import type { BorderEntry, CatalogEntry, IconEntry } from "./catalog";

/** Relative luminance (WCAG) of a `#rrggbb` color, from 0 to 1. */
export function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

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

/** CSS image of one repeat tile, or of the whole icon. Vector, so any size is sharp. */
export function artworkImage(entry: CatalogEntry, color?: string): string {
  const options = color === undefined ? {} : { color };
  return entry.kind === "icon"
    ? renderIcon(entry.asset, options).dataUrl
    : renderBorder(entry.asset, options).backgroundImage;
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

/** An icon that fills its box. */
export function iconFill(entry: IconEntry, color: string): CSSProperties {
  return {
    backgroundImage: artworkImage(entry, color),
    backgroundRepeat: "no-repeat",
    backgroundPosition: "center",
    backgroundSize: "contain",
  };
}

/**
 * The same artwork as a mask over the text color, so every catalog entry is
 * drawn in the page's own ink in either theme and is told apart by its form.
 */
export function inkMask(entry: CatalogEntry): CSSProperties {
  const image = artworkImage(entry);
  const size = entry.kind === "icon" ? "contain" : "auto 100%";
  const repeat = entry.kind === "icon" ? "no-repeat" : "repeat-x";
  return {
    backgroundColor: "currentColor",
    maskImage: image,
    WebkitMaskImage: image,
    maskSize: size,
    WebkitMaskSize: size,
    maskRepeat: repeat,
    WebkitMaskRepeat: repeat,
    maskPosition: "center",
    WebkitMaskPosition: "center",
  };
}
