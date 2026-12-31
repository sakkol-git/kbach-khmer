import type { IconAsset, IconPurpose } from "./contract.js";
import { toCssDataUrl } from "./format.js";
import { readOptions, resolveColor, resolveLabel, resolveWhole } from "./options.js";
import { iconSvg } from "./svg.js";
import { validateIconAsset } from "./validate.js";

/** Options accepted by {@link renderIcon}. */
export interface RenderIconOptions {
  /**
   * Width and height of the square icon in CSS pixels: a whole number within
   * the asset's `size.min`–`size.max` range. Defaults to the asset's default
   * size.
   */
  size?: number | undefined;
  /** Foreground color as `#RRGGBB`. Defaults to the asset's default color. */
  color?: string | undefined;
  /**
   * Accessible name. When set, the SVG gets `role="img"` and this
   * `aria-label`. When omitted, the SVG is marked `aria-hidden="true"`, which
   * suits decorative icons and icons inside a control that has its own name.
   */
  label?: string | undefined;
}

/** Result of {@link renderIcon}: one standalone square SVG. */
export interface IconRender {
  readonly assetId: string;
  readonly revision: string;
  readonly purpose: IconPurpose;
  /** Normalized lowercase `#rrggbb` color used in the output. */
  readonly color: string;
  /** Rendered width and height in CSS pixels. */
  readonly size: number;
  readonly width: number;
  readonly height: number;
  /** Standalone SVG document. */
  readonly svg: string;
  /**
   * The same SVG as a self-contained CSS `url("data:...")` value, for example
   * for `background-image`. It is not an address: for an `<img>`, use
   * `data:image/svg+xml,${encodeURIComponent(svg)}`.
   */
  readonly dataUrl: string;
  readonly mimeType: "image/svg+xml";
  /** Suggested deterministic file name, e.g. `romduol_study-1_48px.svg`. */
  readonly fileName: string;
}

/**
 * Render an icon asset as one standalone, square SVG at the requested size and
 * color. The drawing keeps its proportions at every size.
 *
 * Pure and deterministic: no DOM, network or global state is used, and the
 * same asset revision and options always produce identical strings. Works in
 * browsers and in Node.
 *
 * @throws {KbachKhmerError} for an invalid asset or invalid/unknown options.
 */
export function renderIcon(asset: IconAsset, options?: RenderIconOptions): IconRender {
  const valid = validateIconAsset(asset);
  const opts = readOptions(options, ["size", "color", "label"]);
  const size = resolveWhole(opts.size, "size", valid.size, "CSS pixels", `icon "${valid.id}"`);
  const color = resolveColor(valid, opts.color);
  const label = resolveLabel(opts.label);

  const svg = iconSvg(valid, color, size, label);
  return Object.freeze({
    assetId: valid.id,
    revision: valid.revision,
    purpose: valid.purpose,
    color,
    size,
    width: size,
    height: size,
    svg,
    dataUrl: toCssDataUrl(svg),
    mimeType: "image/svg+xml",
    fileName: `${valid.id}_${valid.revision}_${size}px.svg`,
  });
}
