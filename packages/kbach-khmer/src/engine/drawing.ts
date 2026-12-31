import { TECHNICAL_LIMITS, type Drawing } from "./contract.js";
import { KbachKhmerError, shown } from "./errors.js";
import { toCssDataUrl } from "./format.js";
import { readOptions, resolveColor } from "./options.js";
import { drawingSvg } from "./svg.js";
import { validateDrawing } from "./validate.js";

/** Options accepted by {@link renderDrawing}. */
export interface RenderDrawingOptions {
  /** Foreground color as `#RRGGBB`. Required: a plain drawing has no default color. */
  color: string;
  /**
   * Rendered width in CSS pixels (greater than 0, at most 8192). The height
   * follows from the drawing area's aspect ratio. Defaults to the drawing
   * area's width in user units.
   */
  width?: number | undefined;
}

/** Result of {@link renderDrawing}: one standalone, decorative SVG. */
export interface DrawingRender {
  /** Normalized lowercase `#rrggbb` color used in the output. */
  readonly color: string;
  readonly width: number;
  readonly height: number;
  readonly svg: string;
  /**
   * The same SVG as a self-contained CSS `url("data:...")` value, for example
   * for `background-image`. It is not an address: for an `<img>`, use
   * `data:image/svg+xml,${encodeURIComponent(svg)}`.
   */
  readonly dataUrl: string;
}

/**
 * Render plain geometry ({@link Drawing}) as one standalone SVG, for example
 * to preview imported artwork before it becomes an icon or border asset.
 * The output has the same form as the asset renderers' output: one filled
 * path, no ids, scripts or external references, marked `aria-hidden`.
 *
 * Pure and deterministic, with no DOM or global state.
 *
 * @throws {KbachKhmerError} for an invalid drawing or invalid/unknown options.
 */
export function renderDrawing(drawing: Drawing, options: RenderDrawingOptions): DrawingRender {
  const valid = validateDrawing(drawing);
  const opts = readOptions(options, ["color", "width"]);
  if (opts.color === undefined) {
    throw new KbachKhmerError("INVALID_OPTION", "options.color", "is required");
  }
  const color = resolveColor({ color: { default: "#000000" } }, opts.color);
  const width = opts.width === undefined ? valid.width : opts.width;
  const max = TECHNICAL_LIMITS.maxExportDimension;
  if (typeof width !== "number" || !Number.isFinite(width) || width <= 0 || width > max) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.width",
      `must be a number of CSS pixels greater than 0 and at most ${max}; received ${shown(width)}`,
    );
  }
  const height = (width * valid.height) / valid.width;
  if (height > max) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.width",
      `makes the drawing ${height}px tall; the limit is ${max}px`,
    );
  }
  const svg = drawingSvg(valid.shapes, valid.width, valid.height, color, width, height);
  return Object.freeze({ color, width, height, svg, dataUrl: toCssDataUrl(svg) });
}
