import type { RepeatingPatternAsset } from "./contract.js";
import { KbachKhmerError } from "./errors.js";
import { formatNumber, toCssDataUrl } from "./format.js";
import { readOptions, resolveDimension, resolveTile } from "./options.js";
import { patternSvg, tileSvg } from "./svg.js";
import { validatePatternAsset } from "./validate.js";

/** Options accepted by {@link renderPattern}. */
export interface RenderPatternOptions {
  /** Foreground color as `#RRGGBB`. Defaults to the asset's default color. */
  color?: string | undefined;
  /**
   * Rendered width of ONE repeat unit in CSS pixels. Fractions are allowed, but
   * a size that makes `tileWidth` and `tileHeight` whole numbers gives the
   * cleanest joins. Must lie within the asset's `motifSize.min`–`motifSize.max`
   * range. Defaults to the asset's default motif size.
   */
  motifSize?: number | undefined;
}

/** Options accepted by {@link exportPatternSvg}. */
export interface ExportPatternSvgOptions extends RenderPatternOptions {
  /** Width of the filled area in pixels (integer, 1–8192). */
  width: number;
  /** Height of the filled area in pixels (integer, 1–8192). */
  height: number;
}

/** Result of {@link renderPattern}: one repeat tile plus CSS background values. */
export interface PatternRender {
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
  /** CSS `background-image` value: a self-contained SVG data URL of one tile. */
  readonly backgroundImage: string;
  /** CSS `background-repeat` value. Always `"repeat"`. */
  readonly backgroundRepeat: "repeat";
  /** CSS `background-size` value, e.g. `"72px 72px"`. */
  readonly backgroundSize: string;
  /** CSS `background-position` value. Always `"left top"`. */
  readonly backgroundPosition: "left top";
  /**
   * All of the declarations above as one CSS declaration block. It sets no
   * height: a pattern fills whatever element it is given.
   */
  readonly cssText: string;
}

/** Result of {@link exportPatternSvg}: a filled area, ready to save as a file. */
export interface PatternSvgExport {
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
  /** Number of repeat units in one row (the last may be clipped). */
  readonly columns: number;
  /** Number of rows (the last may be clipped). */
  readonly rows: number;
  /** Standalone SVG document for the COMPLETE area. */
  readonly svg: string;
  readonly mimeType: "image/svg+xml";
  /** Suggested deterministic file name, e.g. `jasmine-net-pattern_study-1_1280x720.svg`. */
  readonly fileName: string;
}

/**
 * Render a repeating pattern asset as one repeat tile and the CSS background
 * values that fill an element with it, sideways and downwards.
 *
 * Pure and deterministic: no DOM, network or global state is used, and the
 * same asset revision and options always produce identical strings.
 *
 * @throws {KbachKhmerError} for an invalid asset or invalid/unknown options.
 */
export function renderPattern(
  asset: RepeatingPatternAsset,
  options?: RenderPatternOptions,
): PatternRender {
  const valid = validatePatternAsset(asset);
  const opts = readOptions(options, ["color", "motifSize"]);
  const { color, motifSize, tileWidth, tileHeight } = resolveTile(valid, opts);

  // Unlike a border, a pattern has no transparent space below its drawing: the
  // next row starts exactly where this one ends.
  const svg = tileSvg(valid, color, tileWidth, tileHeight);
  const backgroundImage = toCssDataUrl(svg);
  const backgroundSize = `${formatNumber(tileWidth)}px ${formatNumber(tileHeight)}px`;
  const cssText =
    `background-image: ${backgroundImage}; ` +
    `background-repeat: repeat; ` +
    `background-size: ${backgroundSize}; ` +
    `background-position: left top;`;

  return Object.freeze({
    assetId: valid.id,
    revision: valid.revision,
    color,
    motifSize,
    tileWidth,
    tileHeight,
    tileSvg: svg,
    backgroundImage,
    backgroundRepeat: "repeat",
    backgroundSize,
    backgroundPosition: "left top",
    cssText,
  });
}

/**
 * Export an area of explicit pixel dimensions filled with a pattern, as a
 * standalone SVG document (as opposed to the single tile from
 * {@link renderPattern}). Repeat units start at the top-left corner, as in the
 * CSS output, and units at the right and bottom edges are clipped.
 *
 * @throws {KbachKhmerError} for an invalid asset or invalid/unknown options.
 */
export function exportPatternSvg(
  asset: RepeatingPatternAsset,
  options: ExportPatternSvgOptions,
): PatternSvgExport {
  const valid = validatePatternAsset(asset);
  const opts = readOptions(options, ["color", "motifSize", "width", "height"]);
  const { color, motifSize, tileWidth, tileHeight } = resolveTile(valid, opts);
  for (const side of ["width", "height"]) {
    if (opts[side] === undefined) {
      throw new KbachKhmerError("INVALID_OPTION", `options.${side}`, "is required");
    }
  }
  const width = resolveDimension(opts.width, "options.width");
  const height = resolveDimension(opts.height, "options.height");

  const { svg, columns, rows } = patternSvg(valid, color, tileWidth, tileHeight, width, height);
  return Object.freeze({
    assetId: valid.id,
    revision: valid.revision,
    color,
    motifSize,
    tileWidth,
    tileHeight,
    width,
    height,
    columns,
    rows,
    svg,
    mimeType: "image/svg+xml",
    fileName: `${valid.id}_${valid.revision}_${width}x${height}.svg`,
  });
}
