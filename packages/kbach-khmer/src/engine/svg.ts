import {
  TECHNICAL_LIMITS,
  type BorderShape,
  type HorizontalBorderAsset,
  type IconAsset,
  type OutlineContour,
  type RepeatingPatternAsset,
} from "./contract.js";
import { KbachKhmerError } from "./errors.js";
import { escapeXmlAttribute, formatNumber as n } from "./format.js";
import { contourArea2, polygonArea2, reverseContour } from "./geometry.js";

export const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

type Point = readonly [number, number];

/** What a border and a pattern have in common for drawing. */
type RepeatingAsset = HorizontalBorderAsset | RepeatingPatternAsset;

/** Placement of one repeat unit: user-space point (x, y) maps to (dx + x·scale, dy + y·scale). */
export interface Placement {
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
}

function polygonPath(points: readonly Point[], { dx, dy, scale }: Placement): string {
  // Wind every subpath clockwise so that overlapping shapes form a union under
  // the default `nonzero` fill rule instead of cancelling each other out.
  const ordered = polygonArea2(points) < 0 ? [...points].reverse() : points;
  const coords = ordered.map(([x, y]) => `${n(dx + x * scale)} ${n(dy + y * scale)}`);
  return `M${coords.join("L")}Z`;
}

function contourPath(contour: OutlineContour, { dx, dy, scale }: Placement): string {
  const at = (x: number, y: number) => `${n(dx + x * scale)} ${n(dy + y * scale)}`;
  // Solid contours wind clockwise like every other shape, holes the other way.
  // Under `nonzero` a hole then cuts its own outline only: another shape drawn
  // over the opening still shows, as it does when shapes are painted in turn.
  const clockwise = contourArea2(contour) >= 0;
  const { start, segments } = clockwise === contour.hole ? reverseContour(contour) : contour;
  const steps = segments.map((s) =>
    s[0] === "L" ? `L${at(s[1], s[2])}` : `C${at(s[1], s[2])} ${at(s[3], s[4])} ${at(s[5], s[6])}`,
  );
  return `M${at(start[0], start[1])}${steps.join("")}Z`;
}

function shapePath(shape: BorderShape, placement: Placement): string {
  switch (shape.type) {
    case "rect": {
      const { x, y, width: w, height: h } = shape;
      return polygonPath(
        [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ],
        placement,
      );
    }
    case "polygon":
      return polygonPath(shape.points, placement);
    case "outline":
      return shape.contours.map((contour) => contourPath(contour, placement)).join("");
    case "circle": {
      const { dx, dy, scale } = placement;
      const cx = dx + shape.cx * scale;
      const cy = dy + shape.cy * scale;
      const r = n(shape.r * scale);
      // Two clockwise half-circle arcs (sweep-flag 1).
      return (
        `M${n(cx - shape.r * scale)} ${n(cy)}` +
        `A${r} ${r} 0 1 1 ${n(cx + shape.r * scale)} ${n(cy)}` +
        `A${r} ${r} 0 1 1 ${n(cx - shape.r * scale)} ${n(cy)}Z`
      );
    }
  }
}

/** Path data for a list of shapes at the given placement. */
export function shapesPath(shapes: readonly BorderShape[], placement: Placement): string {
  return shapes.map((shape) => shapePath(shape, placement)).join("");
}

/** Path data for every shape of one repeat unit at the given placement. */
function repeatUnitPath(asset: RepeatingAsset, placement: Placement): string {
  return shapesPath(asset.shapes, placement);
}

/**
 * All geometry shares one color, so it is emitted as a SINGLE `<path>`.
 * Renderers anti-alias one path as a whole, so shapes that meet exactly at a
 * shared edge (including across repeat-unit boundaries at fractional pixel
 * positions) do not show the faint seams that separate elements produce.
 */
export function pathElement(color: string, d: string): string {
  return `<path fill="${escapeXmlAttribute(color)}" d="${d}"/>`;
}

/**
 * One repeat tile: viewBox equals the repeat unit, rendered at the requested
 * pixel size. Contains no `id` attributes, so any number of tiles from any
 * assets can share a document without collisions.
 */
export function tileSvg(
  asset: RepeatingAsset,
  color: string,
  tileWidth: number,
  tileHeight: number,
): string {
  return unitSvg(asset, color, tileWidth, tileHeight, asset.repeatUnit.height);
}

/**
 * The same tile with transparent space below it, up to `imageHeight` pixels.
 * The drawing keeps its size and place.
 */
export function spacedTileSvg(
  asset: HorizontalBorderAsset,
  color: string,
  tileWidth: number,
  imageHeight: number,
): string {
  const viewHeight = (imageHeight * asset.repeatUnit.width) / tileWidth;
  return unitSvg(asset, color, tileWidth, imageHeight, viewHeight);
}

function unitSvg(
  asset: RepeatingAsset,
  color: string,
  imageWidth: number,
  imageHeight: number,
  viewHeight: number,
): string {
  return (
    `<svg xmlns="${SVG_NAMESPACE}" width="${n(imageWidth)}" height="${n(imageHeight)}" viewBox="0 0 ${n(asset.repeatUnit.width)} ${n(viewHeight)}">` +
    pathElement(color, repeatUnitPath(asset, { dx: 0, dy: 0, scale: 1 })) +
    `</svg>`
  );
}

/**
 * Path data for `rows` rows of `columns` repeat units, row by row. Stops with
 * an error as soon as the file would pass the size limit, before working out
 * the rest. `remedy` tells the caller what to change.
 */
function repeatedPath(
  asset: RepeatingAsset,
  tileWidth: number,
  tileHeight: number,
  columns: number,
  rows: number,
  remedy: string,
): string {
  const scale = tileWidth / asset.repeatUnit.width;
  const tileCount = columns * rows;
  const parts: string[] = [];
  let length = 0;
  for (let i = 0; i < tileCount; i += 1) {
    const dx = (i % columns) * tileWidth;
    const dy = Math.floor(i / columns) * tileHeight;
    const part = repeatUnitPath(asset, { dx, dy, scale });
    // Path data is plain ASCII, so its length is its size in bytes.
    length += part.length;
    if (length > TECHNICAL_LIMITS.maxExportBytes) {
      const megabytes = (bytes: number) => (bytes / 1e6).toFixed(1);
      const estimate = Math.max((length / (i + 1)) * tileCount, length);
      throw new KbachKhmerError(
        "EXPORT_TOO_LARGE",
        "options.width",
        `${tileCount} repeats of this motif would make a file of about ${megabytes(estimate)} MB; the limit is ${megabytes(TECHNICAL_LIMITS.maxExportBytes)} MB. ${remedy}`,
      );
    }
    parts.push(part);
  }
  return parts.join("");
}

function repeatedSvg(color: string, d: string, width: number, height: number): string {
  return (
    `<svg xmlns="${SVG_NAMESPACE}" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">` +
    pathElement(color, d) +
    `</svg>`
  );
}

/**
 * A complete border of `outputWidth` × `outputHeight` pixels. Repeat units are
 * placed left to right from the top-left corner, matching
 * `background-repeat: repeat-x; background-position: left top`. The last unit
 * is clipped by the SVG viewport when the width ends partway through a repeat,
 * and any height below the tile row is left transparent.
 *
 * Coordinates are written out in output pixels, one placement per repeat unit,
 * rather than with `<pattern>`/`<use>`, so the file has no `id` references and
 * opens the same way in any SVG viewer.
 */
export function borderSvg(
  asset: HorizontalBorderAsset,
  color: string,
  tileWidth: number,
  outputWidth: number,
  outputHeight: number,
): { svg: string; tileCount: number } {
  const tileCount = Math.ceil(outputWidth / tileWidth);
  const remedy = "Use a larger motif size or a narrower border";
  const d = repeatedPath(asset, tileWidth, 0, tileCount, 1, remedy);
  return { svg: repeatedSvg(color, d, outputWidth, outputHeight), tileCount };
}

/**
 * A surface of `outputWidth` × `outputHeight` pixels filled with a pattern, row
 * by row from the top-left corner, matching `background-repeat: repeat`. Units
 * at the right and bottom are clipped by the SVG viewport. Coordinates are
 * written out as in {@link borderSvg}.
 */
export function patternSvg(
  asset: RepeatingPatternAsset,
  color: string,
  tileWidth: number,
  tileHeight: number,
  outputWidth: number,
  outputHeight: number,
): { svg: string; columns: number; rows: number } {
  const columns = Math.ceil(outputWidth / tileWidth);
  const rows = Math.ceil(outputHeight / tileHeight);
  const remedy = "Use a larger motif size or a smaller area";
  const d = repeatedPath(asset, tileWidth, tileHeight, columns, rows, remedy);
  return { svg: repeatedSvg(color, d, outputWidth, outputHeight), columns, rows };
}

/**
 * A standalone square icon. The viewBox is the icon's own grid, and `size`
 * sets the rendered width and height, so the drawing scales proportionally.
 *
 * Without a label the SVG is marked decorative (`aria-hidden="true"`). With a
 * label it is exposed as one image (`role="img"` and `aria-label`). Like the
 * border output it has no `id` attributes, scripts or external references.
 */
export function iconSvg(
  asset: IconAsset,
  color: string,
  size: number,
  label: string | undefined,
): string {
  const grid = n(asset.grid);
  const a11y =
    label === undefined
      ? `aria-hidden="true"`
      : `role="img" aria-label="${escapeXmlAttribute(label)}"`;
  return (
    `<svg xmlns="${SVG_NAMESPACE}" width="${n(size)}" height="${n(size)}" viewBox="0 0 ${grid} ${grid}" ${a11y}>` +
    pathElement(color, shapesPath(asset.shapes, { dx: 0, dy: 0, scale: 1 })) +
    `</svg>`
  );
}

/**
 * A plain drawing (no asset record) scaled to `outputWidth` × `outputHeight`
 * pixels. Decorative (`aria-hidden="true"`); used for authoring previews.
 */
export function drawingSvg(
  shapes: readonly BorderShape[],
  width: number,
  height: number,
  color: string,
  outputWidth: number,
  outputHeight: number,
): string {
  return (
    `<svg xmlns="${SVG_NAMESPACE}" width="${n(outputWidth)}" height="${n(outputHeight)}" viewBox="0 0 ${n(width)} ${n(height)}" aria-hidden="true">` +
    pathElement(color, shapesPath(shapes, { dx: 0, dy: 0, scale: 1 })) +
    `</svg>`
  );
}
