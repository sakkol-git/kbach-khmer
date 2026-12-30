import {
  BORDER_SCHEMA_VERSION,
  type BorderShape,
  type Drawing,
  ICON_SCHEMA_VERSION,
  PATTERN_SCHEMA_VERSION,
  TECHNICAL_LIMITS,
  type HorizontalBorderAsset,
  type IconAsset,
  type OutlineContour,
  type RepeatingPatternAsset,
} from "./contract.js";
import { KbachKhmerError } from "./errors.js";
import { shapeBounds, type ShapeBounds } from "./geometry.js";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REVISION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
/** Supported color format for this release: six-digit hex, e.g. `#8B5E34`. */
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const MAX_TEXT_LENGTH = 1000;
const PUBLICATION_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\/r[1-9][0-9]*$/;
const SHA256_PATTERN = /^[0-9a-f]{64}$/;
const ISO_INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;

type UnknownRecord = Record<string, unknown>;

function invalid(path: string, message: string): never {
  throw new KbachKhmerError("INVALID_ASSET", path, message);
}

function isPlainObject(value: unknown): value is UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function expectObject(value: unknown, path: string): UnknownRecord {
  if (!isPlainObject(value)) invalid(path, "must be a plain object");
  return value;
}

function expectKeys(value: UnknownRecord, path: string, allowed: readonly string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) invalid(`${path}.${key}`, "is not a supported field");
  }
  for (const key of allowed) {
    if (!(key in value)) invalid(`${path}.${key}`, "is required");
  }
}

function expectFinite(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    invalid(path, "must be a finite number");
  }
  return value;
}

function expectString(value: unknown, path: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    invalid(path, "must be a non-empty string");
  }
  if (value.length > maxLength) invalid(path, `must be at most ${maxLength} characters`);
  return value;
}

function expectInRange(value: number, path: string, min: number, max: number): void {
  if (value < min || value > max) invalid(path, `must be between ${min} and ${max}`);
}

/** True when `color` uses the supported `#RRGGBB` format. */
export function isHexColor(color: unknown): color is string {
  return typeof color === "string" && HEX_COLOR_PATTERN.test(color);
}

function validateShape(
  raw: unknown,
  path: string,
  width: number,
  height: number,
  area = "repeat unit",
): void {
  const shape = expectObject(raw, path);
  const inX = (v: unknown, p: string) => expectInRange(expectFinite(v, p), p, 0, width);
  const inY = (v: unknown, p: string) => expectInRange(expectFinite(v, p), p, 0, height);

  switch (shape.type) {
    case "rect": {
      expectKeys(shape, path, ["type", "x", "y", "width", "height"]);
      inX(shape.x, `${path}.x`);
      inY(shape.y, `${path}.y`);
      const w = expectFinite(shape.width, `${path}.width`);
      const h = expectFinite(shape.height, `${path}.height`);
      if (w <= 0) invalid(`${path}.width`, "must be greater than 0");
      if (h <= 0) invalid(`${path}.height`, "must be greater than 0");
      if ((shape.x as number) + w > width) invalid(path, `extends beyond the ${area} width`);
      if ((shape.y as number) + h > height) invalid(path, `extends beyond the ${area} height`);
      return;
    }
    case "polygon": {
      expectKeys(shape, path, ["type", "points"]);
      const points = shape.points;
      if (!Array.isArray(points)) invalid(`${path}.points`, "must be an array of [x, y] pairs");
      if (points.length < 3 || points.length > TECHNICAL_LIMITS.maxPolygonPoints) {
        invalid(
          `${path}.points`,
          `must contain between 3 and ${TECHNICAL_LIMITS.maxPolygonPoints} points`,
        );
      }
      points.forEach((point: unknown, i) => {
        const pointPath = `${path}.points[${i}]`;
        if (!Array.isArray(point) || point.length !== 2) {
          invalid(pointPath, "must be an [x, y] pair");
        }
        inX(point[0], `${pointPath}[0]`);
        inY(point[1], `${pointPath}[1]`);
      });
      return;
    }
    case "circle": {
      expectKeys(shape, path, ["type", "cx", "cy", "r"]);
      const cx = expectFinite(shape.cx, `${path}.cx`);
      const cy = expectFinite(shape.cy, `${path}.cy`);
      const r = expectFinite(shape.r, `${path}.r`);
      if (r <= 0) invalid(`${path}.r`, "must be greater than 0");
      if (cx - r < 0 || cx + r > width || cy - r < 0 || cy + r > height) {
        invalid(path, `must lie entirely inside the ${area}`);
      }
      return;
    }
    case "outline":
      validateOutline(shape, path, width, height, area);
      return;
    default:
      invalid(`${path}.type`, 'must be one of "rect", "polygon", "circle" or "outline"');
  }
}

/** Numbers after the letter: an end point, preceded by two control points for a curve. */
const SEGMENT_LENGTH: Record<string, number> = { L: 3, C: 7 };

function validateOutline(
  shape: UnknownRecord,
  path: string,
  width: number,
  height: number,
  area: string,
): void {
  expectKeys(shape, path, ["type", "contours"]);
  const { contours } = shape;
  const { maxOutlineContours, maxOutlineSegments } = TECHNICAL_LIMITS;
  if (!Array.isArray(contours) || contours.length === 0 || contours.length > maxOutlineContours) {
    invalid(`${path}.contours`, `must contain between 1 and ${maxOutlineContours} contours`);
  }
  // Control points may lie outside the drawing area, but never this far when
  // the curve itself stays inside. The range keeps the arithmetic finite.
  const inReach = (v: unknown, p: string, size: number) =>
    expectInRange(expectFinite(v, p), p, -3 * size, 4 * size);

  contours.forEach((raw: unknown, i) => {
    const contourPath = `${path}.contours[${i}]`;
    const contour = expectObject(raw, contourPath);
    expectKeys(contour, contourPath, ["start", "segments", "hole"]);
    const { start, segments, hole } = contour;
    if (typeof hole !== "boolean") invalid(`${contourPath}.hole`, "must be true or false");
    if (!Array.isArray(start) || start.length !== 2) {
      invalid(`${contourPath}.start`, "must be an [x, y] pair");
    }
    inReach(start[0], `${contourPath}.start[0]`, width);
    inReach(start[1], `${contourPath}.start[1]`, height);
    if (!Array.isArray(segments) || segments.length > maxOutlineSegments) {
      invalid(
        `${contourPath}.segments`,
        `must be an array of at most ${maxOutlineSegments} segments`,
      );
    }
    segments.forEach((segment: unknown, j) => {
      const segmentPath = `${contourPath}.segments[${j}]`;
      if (!Array.isArray(segment) || segment.length !== SEGMENT_LENGTH[String(segment[0])]) {
        invalid(segmentPath, 'must be ["L", x, y] or ["C", x1, y1, x2, y2, x, y]');
      }
      for (let k = 1; k < segment.length; k += 1) {
        inReach(segment[k], `${segmentPath}[${k}]`, k % 2 === 1 ? width : height);
      }
    });
    // One curve can enclose an area with its closing line; one straight line cannot.
    if (segments.length < 2 && segments[0]?.[0] !== "C") {
      invalid(`${contourPath}.segments`, "must contain at least two lines or one curve");
    }
    const [minX, minY, maxX, maxY] = boundsOf(contour);
    const t = TECHNICAL_LIMITS.outlineEdgeTolerance;
    if (minX < -t || minY < -t || maxX > width + t || maxY > height + t) {
      invalid(contourPath, `must lie entirely inside the ${area}, including its curves`);
    }
  });

  const checked = contours as unknown as OutlineContour[];
  const solids = checked.filter((c) => !c.hole).map(boundsOf);
  if (solids.length === 0) invalid(`${path}.contours`, "must include a contour that is not a hole");
  checked.forEach((contour, i) => {
    if (!contour.hole) return;
    const h = boundsOf(contour);
    const t = TECHNICAL_LIMITS.outlineEdgeTolerance;
    const covered = solids.some(
      (s) => h[0] >= s[0] - t && h[1] >= s[1] - t && h[2] <= s[2] + t && h[3] <= s[3] + t,
    );
    if (!covered) invalid(`${path}.contours[${i}]`, "is a hole outside every solid contour");
  });
}

function boundsOf(contour: unknown): ShapeBounds {
  return shapeBounds({ type: "outline", contours: [contour as OutlineContour] });
}

function validateIdentity(asset: UnknownRecord): void {
  const id = expectString(asset.id, "asset.id", TECHNICAL_LIMITS.maxIdentifierLength);
  if (!ID_PATTERN.test(id)) invalid("asset.id", "must be lowercase kebab-case, e.g. pilot-border");
  const revision = expectString(
    asset.revision,
    "asset.revision",
    TECHNICAL_LIMITS.maxIdentifierLength,
  );
  if (!REVISION_PATTERN.test(revision)) {
    invalid("asset.revision", "may contain only letters, digits, '.', '_' and '-'");
  }
  expectString(asset.label, "asset.label", MAX_TEXT_LENGTH);
}

function validateShapes(
  shapes: unknown,
  width: number,
  height: number,
  area: string,
  path = "asset.shapes",
): void {
  if (!Array.isArray(shapes) || shapes.length === 0) {
    invalid(path, "must be a non-empty array");
  }
  if (shapes.length > TECHNICAL_LIMITS.maxShapes) {
    invalid(path, `must contain at most ${TECHNICAL_LIMITS.maxShapes} shapes`);
  }
  shapes.forEach((shape: unknown, i) => validateShape(shape, `${path}[${i}]`, width, height, area));
  let segments = 0;
  for (const shape of shapes as BorderShape[]) {
    if (shape.type === "outline") for (const c of shape.contours) segments += c.segments.length;
  }
  if (segments > TECHNICAL_LIMITS.maxOutlineSegments) {
    invalid(
      path,
      `must contain at most ${TECHNICAL_LIMITS.maxOutlineSegments} outline segments in total; found ${segments}`,
    );
  }
}

function validateColor(value: unknown): void {
  const color = expectObject(value, "asset.color");
  expectKeys(color, "asset.color", ["default"]);
  if (!isHexColor(color.default)) invalid("asset.color.default", "must be a #RRGGBB hex color");
}

function validateProvenanceAndReview(asset: UnknownRecord): void {
  const provenance = expectObject(asset.provenance, "asset.provenance");
  if (provenance.kind === "development-fixture") {
    expectKeys(provenance, "asset.provenance", ["kind", "author", "note"]);
    expectString(provenance.author, "asset.provenance.author", MAX_TEXT_LENGTH);
    expectString(provenance.note, "asset.provenance.note", MAX_TEXT_LENGTH);
  } else if (provenance.kind === "release-snapshot") {
    expectKeys(provenance, "asset.provenance", ["kind", "releaseManifest", "note"]);
    expectString(provenance.releaseManifest, "asset.provenance.releaseManifest", MAX_TEXT_LENGTH);
    expectString(provenance.note, "asset.provenance.note", MAX_TEXT_LENGTH);
  } else if (provenance.kind === "catalog-publication") {
    expectKeys(provenance, "asset.provenance", [
      "kind",
      "publication",
      "sourceSha256",
      "publishedAt",
      "note",
    ]);
    const publication = expectString(
      provenance.publication,
      "asset.provenance.publication",
      MAX_TEXT_LENGTH,
    );
    if (!PUBLICATION_PATTERN.test(publication)) {
      invalid("asset.provenance.publication", "must look like <asset-id>/r<number>");
    }
    const sha = expectString(provenance.sourceSha256, "asset.provenance.sourceSha256", 64);
    if (!SHA256_PATTERN.test(sha)) {
      invalid("asset.provenance.sourceSha256", "must be 64 lowercase hexadecimal characters");
    }
    const publishedAt = expectString(
      provenance.publishedAt,
      "asset.provenance.publishedAt",
      MAX_TEXT_LENGTH,
    );
    if (!ISO_INSTANT_PATTERN.test(publishedAt) || Number.isNaN(Date.parse(publishedAt))) {
      invalid("asset.provenance.publishedAt", "must be an ISO 8601 UTC timestamp");
    }
    expectString(provenance.note, "asset.provenance.note", MAX_TEXT_LENGTH);
  } else {
    invalid(
      "asset.provenance.kind",
      'must be "development-fixture", "release-snapshot" or "catalog-publication"',
    );
  }

  const review = expectObject(asset.review, "asset.review");
  expectKeys(review, "asset.review", ["status"]);
  if (review.status !== "not-reviewed" && review.status !== "approved") {
    invalid("asset.review.status", 'must be "not-reviewed" or "approved"');
  }
  if (provenance.kind === "development-fixture" && review.status !== "not-reviewed") {
    invalid("asset.review.status", 'a development fixture must be "not-reviewed"');
  }
  if (provenance.kind === "release-snapshot" && review.status !== "approved") {
    invalid("asset.review.status", 'a release snapshot asset must be "approved"');
  }
  // Catalog publication follows a workflow review, which is not a cultural review.
  if (provenance.kind === "catalog-publication" && review.status !== "not-reviewed") {
    invalid("asset.review.status", 'a catalog publication must be "not-reviewed"');
  }
}

/** The fields that borders and patterns share: one repeat unit and its motif sizes. */
function validateRepeatingAsset(
  asset: UnknownRecord,
  kind: "horizontal-border" | "repeating-pattern",
): void {
  expectKeys(asset, "asset", [
    "schemaVersion",
    "kind",
    "id",
    "revision",
    "label",
    "repeatUnit",
    "shapes",
    "color",
    "motifSize",
    "provenance",
    "review",
  ]);

  if (asset.kind !== kind) invalid("asset.kind", `must be "${kind}"`);

  validateIdentity(asset);

  const unit = expectObject(asset.repeatUnit, "asset.repeatUnit");
  expectKeys(unit, "asset.repeatUnit", ["width", "height"]);
  const width = expectFinite(unit.width, "asset.repeatUnit.width");
  const height = expectFinite(unit.height, "asset.repeatUnit.height");
  for (const [v, p] of [
    [width, "asset.repeatUnit.width"],
    [height, "asset.repeatUnit.height"],
  ] as const) {
    if (v <= 0 || v > TECHNICAL_LIMITS.maxRepeatUnitDimension) {
      invalid(p, `must be greater than 0 and at most ${TECHNICAL_LIMITS.maxRepeatUnitDimension}`);
    }
  }

  validateShapes(asset.shapes, width, height, "repeat unit");
  validateColor(asset.color);

  const size = expectObject(asset.motifSize, "asset.motifSize");
  expectKeys(size, "asset.motifSize", ["default", "min", "max"]);
  const min = expectFinite(size.min, "asset.motifSize.min");
  const max = expectFinite(size.max, "asset.motifSize.max");
  const def = expectFinite(size.default, "asset.motifSize.default");
  const { minMotifSize, maxMotifSize } = TECHNICAL_LIMITS;
  expectInRange(min, "asset.motifSize.min", minMotifSize, maxMotifSize);
  expectInRange(max, "asset.motifSize.max", minMotifSize, maxMotifSize);
  if (min > max) invalid("asset.motifSize", "min must not be greater than max");
  expectInRange(def, "asset.motifSize.default", min, max);

  validateProvenanceAndReview(asset);
}

/**
 * Validate an unknown value against the horizontal border contract and return
 * it typed. Throws {@link KbachKhmerError} describing the first problem found.
 *
 * Shapes must lie inside the repeat unit so that tiles join edge to edge
 * without depending on overflow behaviour.
 */
export function validateBorderAsset(value: unknown): HorizontalBorderAsset {
  const asset = expectObject(value, "asset");

  // Check the schema version first so a future schema reports the real problem.
  if (asset.schemaVersion !== BORDER_SCHEMA_VERSION) {
    throw new KbachKhmerError(
      "UNSUPPORTED_SCHEMA_VERSION",
      "asset.schemaVersion",
      `schema version ${JSON.stringify(asset.schemaVersion)} is not supported; this engine supports version ${BORDER_SCHEMA_VERSION}`,
    );
  }
  validateRepeatingAsset(asset, "horizontal-border");
  return value as HorizontalBorderAsset;
}

/**
 * Validate an unknown value against the repeating pattern contract and return
 * it typed. Throws {@link KbachKhmerError} describing the first problem found.
 *
 * Shapes must lie inside the repeat unit. A motif that crosses an edge is
 * therefore cut there, with the rest of it at the opposite edge. This function
 * cannot tell whether such halves match: that needs a look at the drawing.
 */
export function validatePatternAsset(value: unknown): RepeatingPatternAsset {
  const asset = expectObject(value, "asset");

  if (asset.schemaVersion !== PATTERN_SCHEMA_VERSION) {
    throw new KbachKhmerError(
      "UNSUPPORTED_SCHEMA_VERSION",
      "asset.schemaVersion",
      `schema version ${JSON.stringify(asset.schemaVersion)} is not supported; this engine supports pattern version ${PATTERN_SCHEMA_VERSION}`,
    );
  }
  validateRepeatingAsset(asset, "repeating-pattern");
  return value as RepeatingPatternAsset;
}

/**
 * Validate an unknown value against the icon contract and return it typed.
 * Throws {@link KbachKhmerError} describing the first problem found.
 *
 * The grid is square and every shape must lie inside it, so an icon renders
 * the same at any size without clipping.
 */
export function validateIconAsset(value: unknown): IconAsset {
  const asset = expectObject(value, "asset");

  if (asset.schemaVersion !== ICON_SCHEMA_VERSION) {
    throw new KbachKhmerError(
      "UNSUPPORTED_SCHEMA_VERSION",
      "asset.schemaVersion",
      `schema version ${JSON.stringify(asset.schemaVersion)} is not supported; this engine supports icon version ${ICON_SCHEMA_VERSION}`,
    );
  }

  expectKeys(asset, "asset", [
    "schemaVersion",
    "kind",
    "id",
    "revision",
    "label",
    "grid",
    "shapes",
    "purpose",
    "color",
    "size",
    "provenance",
    "review",
  ]);

  if (asset.kind !== "icon") invalid("asset.kind", 'must be "icon"');
  validateIdentity(asset);

  const grid = expectFinite(asset.grid, "asset.grid");
  if (grid <= 0 || grid > TECHNICAL_LIMITS.maxIconGrid) {
    invalid("asset.grid", `must be greater than 0 and at most ${TECHNICAL_LIMITS.maxIconGrid}`);
  }
  validateShapes(asset.shapes, grid, grid, "icon grid");

  if (asset.purpose !== "functional" && asset.purpose !== "decorative") {
    invalid("asset.purpose", 'must be "functional" or "decorative"');
  }
  validateColor(asset.color);

  const size = expectObject(asset.size, "asset.size");
  expectKeys(size, "asset.size", ["default", "min", "max"]);
  const min = expectFinite(size.min, "asset.size.min");
  const max = expectFinite(size.max, "asset.size.max");
  const def = expectFinite(size.default, "asset.size.default");
  const { minIconSize, maxIconSize } = TECHNICAL_LIMITS;
  expectInRange(min, "asset.size.min", minIconSize, maxIconSize);
  expectInRange(max, "asset.size.max", minIconSize, maxIconSize);
  if (min > max) invalid("asset.size", "min must not be greater than max");
  expectInRange(def, "asset.size.default", min, max);

  validateProvenanceAndReview(asset);

  return value as IconAsset;
}

/**
 * Validate plain geometry that is not (yet) a package asset: a drawing area
 * and the shapes inside it, using the same shape rules and technical limits
 * as icons and borders. Authoring tools use it to check imported or draft
 * artwork before any asset record, provenance or review status exists.
 *
 * Throws {@link KbachKhmerError} (code `INVALID_ASSET`, paths starting with
 * `drawing.`) describing the first problem found.
 */
export function validateDrawing(value: unknown): Drawing {
  const drawing = expectObject(value, "drawing");
  expectKeys(drawing, "drawing", ["width", "height", "shapes"]);
  const width = expectFinite(drawing.width, "drawing.width");
  const height = expectFinite(drawing.height, "drawing.height");
  for (const [v, p] of [
    [width, "drawing.width"],
    [height, "drawing.height"],
  ] as const) {
    if (v <= 0 || v > TECHNICAL_LIMITS.maxRepeatUnitDimension) {
      invalid(p, `must be greater than 0 and at most ${TECHNICAL_LIMITS.maxRepeatUnitDimension}`);
    }
  }
  validateShapes(drawing.shapes, width, height, "drawing area", "drawing.shapes");
  return value as Drawing;
}
