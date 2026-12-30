import { TECHNICAL_LIMITS, type HorizontalBorderAsset } from "./contract.js";
import { KbachKhmerError } from "./errors.js";
import { formatNumber, toCssDataUrl } from "./format.js";
import { borderSvg, spacedTileSvg, tileSvg } from "./svg.js";
import { readOptions, resolveColor, type UnknownRecord } from "./options.js";
import { validateBorderAsset } from "./validate.js";

/**
 * Transparent pixels below the drawing in the CSS background image. Browsers
 * blend the edges of a scaled background as if it also repeated vertically.
 * Without this space, a border that is scaled or printed can show a faint copy
 * of its lower edge above it, and of its upper edge below it.
 */
const BACKGROUND_SPACE = 4;

/** Options accepted by {@link renderBorder}. */
export interface RenderBorderOptions {
  /** Foreground color as `#RRGGBB`. Defaults to the asset's default color. */
  color?: string;
  /**
   * Rendered width of ONE repeat unit in CSS pixels. Fractions are allowed.
   * Must lie within the asset's `motifSize.min`–`motifSize.max` range.
   * Defaults to the asset's default motif size.
   */
  motifSize?: number;
}

/** Options accepted by {@link exportBorderSvg}. */
export interface ExportBorderSvgOptions extends RenderBorderOptions {
  /** Width of the complete exported border in pixels (integer, 1–8192). */
  width: number;
  /**
   * Height of the exported border in pixels (integer, 1–8192). Defaults to the
   * tile height rounded up to a whole pixel.
   */
  height?: number;
}

/** Result of {@link renderBorder}: one repeat tile plus CSS background values. */
export interface BorderRender {
  readonly assetId: string;
  readonly revision: string;
  /** Normalized lowercase `#rrggbb` color used in the output. */
  readonly color: string;
  /** Repeat-unit width in CSS pixels (equal to `tileWidth`). */
  readonly motifSize: number;
  /** Width of one repeat tile in CSS pixels. */
  readonly tileWidth: number;
  /** Height of one repeat tile in CSS pixels, derived from the aspect ratio. */
  readonly tileHeight: number;
  /** Standalone SVG markup for a SINGLE repeat tile. */
  readonly tileSvg: string;
  /**
   * CSS `background-image` value: a self-contained SVG data URL of one tile,
   * with a little transparent space below the drawing. Use it with
   * `backgroundSize`. For the drawing alone, use `tileSvg`.
   */
  readonly backgroundImage: string;
  /** CSS `background-repeat` value. Always `"repeat-x"`. */
  readonly backgroundRepeat: "repeat-x";
  /** CSS `background-size` value of the image with its space, e.g. `"48px 20px"`. */
  readonly backgroundSize: string;
  /** CSS `background-position` value. Always `"left top"`. */
  readonly backgroundPosition: "left top";
  /** Suggested CSS `height` for an element showing exactly one row, e.g. `"16px"`. */
  readonly height: string;
  /** All of the declarations above as one CSS declaration block. */
  readonly cssText: string;
}

/** Result of {@link exportBorderSvg}: a complete border, ready to save as a file. */
export interface BorderSvgExport {
  readonly assetId: string;
  readonly revision: string;
  readonly color: string;
  readonly motifSize: number;
  readonly tileWidth: number;
  readonly tileHeight: number;
  /** Export width in pixels. */
  readonly width: number;
  /** Export height in pixels. */
  readonly height: number;
  /** Number of repeat units drawn (the last may be clipped). */
  readonly tileCount: number;
  /** Standalone SVG document for the COMPLETE border. */
  readonly svg: string;
  readonly mimeType: "image/svg+xml";
  /** Suggested deterministic file name, e.g. `kbach-angkor-border_study-1_1280x120.svg`. */
  readonly fileName: string;
}

function resolveMotifSize(asset: HorizontalBorderAsset, value: unknown): number {
  const size = value === undefined ? asset.motifSize.default : value;
  if (typeof size !== "number" || !Number.isFinite(size)) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.motifSize",
      `must be a finite number of CSS pixels; received ${String(size)}`,
    );
  }
  const { min, max } = asset.motifSize;
  if (size < min || size > max) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.motifSize",
      `must be between ${min} and ${max} CSS pixels for asset "${asset.id}"; received ${size}`,
    );
  }
  return size;
}

function resolveDimension(value: unknown, path: string): number {
  const max = TECHNICAL_LIMITS.maxExportDimension;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > max) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      path,
      `must be a whole number of pixels between 1 and ${max}; received ${String(value)}`,
    );
  }
  return value;
}

function resolveTile(asset: HorizontalBorderAsset, options: UnknownRecord) {
  const color = resolveColor(asset, options.color);
  const motifSize = resolveMotifSize(asset, options.motifSize);
  const tileWidth = motifSize;
  // Aspect ratio is preserved: height scales by the same factor as width.
  const tileHeight = (motifSize * asset.repeatUnit.height) / asset.repeatUnit.width;
  return { color, motifSize, tileWidth, tileHeight };
}

/**
 * Render a horizontal border asset as one repeat tile and the CSS background
 * values that repeat it across an element.
 *
 * Pure and deterministic: no DOM, network or global state is used, and the
 * same asset revision and options always produce identical strings.
 *
 * @throws {KbachKhmerError} for an invalid asset or invalid/unknown options.
 */
export function renderBorder(
  asset: HorizontalBorderAsset,
  options?: RenderBorderOptions,
): BorderRender {
  const valid = validateBorderAsset(asset);
  const opts = readOptions(options, ["color", "motifSize"]);
  const { color, motifSize, tileWidth, tileHeight } = resolveTile(valid, opts);

  const svg = tileSvg(valid, color, tileWidth, tileHeight);
  const w = formatNumber(tileWidth);
  const h = formatNumber(tileHeight);
  // A whole number of pixels, so the drawing is not resampled for a fraction.
  const imageHeight = Math.ceil(tileHeight) + BACKGROUND_SPACE;
  const backgroundImage = toCssDataUrl(spacedTileSvg(valid, color, tileWidth, imageHeight));
  const backgroundSize = `${w}px ${formatNumber(imageHeight)}px`;
  const height = `${h}px`;
  const cssText =
    `background-image: ${backgroundImage}; ` +
    `background-repeat: repeat-x; ` +
    `background-size: ${backgroundSize}; ` +
    `background-position: left top; ` +
    `height: ${height};`;

  return Object.freeze({
    assetId: valid.id,
    revision: valid.revision,
    color,
    motifSize,
    tileWidth,
    tileHeight,
    tileSvg: svg,
    backgroundImage,
    backgroundRepeat: "repeat-x",
    backgroundSize,
    backgroundPosition: "left top",
    height,
    cssText,
  });
}

/**
 * Export a COMPLETE horizontal border of explicit pixel dimensions as a
 * standalone SVG document (as opposed to the single tile from
 * {@link renderBorder}). Repeat units start at the left edge, as in the CSS
 * output, and the last unit is clipped where the width ends.
 *
 * @throws {KbachKhmerError} for an invalid asset or invalid/unknown options.
 */
export function exportBorderSvg(
  asset: HorizontalBorderAsset,
  options: ExportBorderSvgOptions,
): BorderSvgExport {
  const valid = validateBorderAsset(asset);
  if (options === undefined) {
    throw new KbachKhmerError("INVALID_OPTION", "options.width", "is required");
  }
  const opts = readOptions(options, ["color", "motifSize", "width", "height"]);
  const { color, motifSize, tileWidth, tileHeight } = resolveTile(valid, opts);
  if (opts.width === undefined) {
    throw new KbachKhmerError("INVALID_OPTION", "options.width", "is required");
  }
  const width = resolveDimension(opts.width, "options.width");
  const height =
    opts.height === undefined
      ? Math.min(Math.ceil(tileHeight), TECHNICAL_LIMITS.maxExportDimension)
      : resolveDimension(opts.height, "options.height");

  const { svg, tileCount } = borderSvg(valid, color, tileWidth, width, height);
  return Object.freeze({
    assetId: valid.id,
    revision: valid.revision,
    color,
    motifSize,
    tileWidth,
    tileHeight,
    width,
    height,
    tileCount,
    svg,
    mimeType: "image/svg+xml",
    fileName: `${valid.id}_${valid.revision}_${width}x${height}.svg`,
  });
}
