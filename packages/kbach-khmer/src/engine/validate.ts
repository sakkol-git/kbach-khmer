import {
  BORDER_SCHEMA_VERSION,
  type BorderShape,
  type Drawing,
  ICON_SCHEMA_VERSION,
  LOADER_SCHEMA_VERSION,
  PATTERN_SCHEMA_VERSION,
  TECHNICAL_LIMITS,
  type HorizontalBorderAsset,
  type IconAsset,
  type LoaderAsset,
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

/** The function that draws each kind of asset. */
const DRAWN_BY = new Map<unknown, string>([
  ["horizontal-border", "renderBorder"],
  ["repeating-pattern", "renderPattern"],
  ["icon", "renderIcon"],
  ["loader", "renderLoader"],
]);

/** Call it before the other fields: they differ between kinds and hide the real problem. */
function expectKind(asset: UnknownRecord, kind: string): void {
  // `expectKeys` reports a missing kind.
  if (!("kind" in asset) || asset.kind === kind) return;
  const drawnBy = DRAWN_BY.get(asset.kind);
  invalid(
    "asset.kind",
    `must be "${kind}"; received ${JSON.stringify(asset.kind)}` +
      (drawnBy ? `, which ${drawnBy} draws` : ""),
  );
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

function validateRange(
  value: unknown,
  path: string,
  lowest: number,
  highest: number,
): { min: number; max: number } {
  const range = expectObject(value, path);
  expectKeys(range, path, ["default", "min", "max"]);
  const min = expectFinite(range.min, `${path}.min`);
  const max = expectFinite(range.max, `${path}.max`);
  const def = expectFinite(range.default, `${path}.default`);
  expectInRange(min, `${path}.min`, lowest, highest);
  expectInRange(max, `${path}.max`, lowest, highest);
  if (min > max) invalid(path, "min must not be greater than max");
  expectInRange(def, `${path}.default`, min, max);
  return { min, max };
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
  expectKind(asset, kind);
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

  const { minMotifSize, maxMotifSize } = TECHNICAL_LIMITS;
  validateRange(asset.motifSize, "asset.motifSize", minMotifSize, maxMotifSize);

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

  expectKind(asset, "icon");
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

  const { minIconSize, maxIconSize } = TECHNICAL_LIMITS;
  validateRange(asset.size, "asset.size", minIconSize, maxIconSize);

  validateProvenanceAndReview(asset);

  return value as IconAsset;
}

/** The fields of each motion besides `type`. */
const MOTION_FIELDS: Record<string, readonly string[]> = {
  turn: ["center", "turns"],
  run: ["direction", "distance", "times"],
  swing: ["center", "from", "to", "phase", "times"],
  grow: ["center", "from", "phase", "times"],
  shift: ["x", "y", "phase", "times"],
  fade: ["from", "phase", "times"],
  trail: ["from", "phase", "times"],
};

function validateMotion(
  raw: unknown,
  path: string,
  area: { width: number; height: number },
  shortestCycle: number,
): void {
  const motion = expectObject(raw, path);
  const type = String(motion.type);
  const fields = Object.hasOwn(MOTION_FIELDS, type) ? MOTION_FIELDS[type] : undefined;
  if (!fields) invalid(`${path}.type`, `must be one of ${Object.keys(MOTION_FIELDS).join(", ")}`);
  expectKeys(motion, path, ["type", ...fields]);
  const number = (key: string, min: number, max: number) =>
    expectInRange(expectFinite(motion[key], `${path}.${key}`), `${path}.${key}`, min, max);

  if (fields.includes("center")) {
    const { center } = motion;
    if (!Array.isArray(center) || center.length !== 2) {
      invalid(`${path}.center`, "must be an [x, y] pair");
    }
    expectInRange(expectFinite(center[0], `${path}.center[0]`), `${path}.center[0]`, 0, area.width);
    expectInRange(
      expectFinite(center[1], `${path}.center[1]`),
      `${path}.center[1]`,
      0,
      area.height,
    );
  }
  if (fields.includes("times")) {
    number("times", 1, 12);
    if (!Number.isInteger(motion.times)) invalid(`${path}.times`, "must be a whole number");
  }
  if (type === "turn") {
    number("turns", -12, 12);
    if (!Number.isInteger(motion.turns) || motion.turns === 0) {
      invalid(`${path}.turns`, "must be a whole number other than 0, so the cycle joins up");
    }
  } else if (type === "run") {
    if (motion.direction !== "left" && motion.direction !== "right") {
      invalid(`${path}.direction`, 'must be "left" or "right"');
    }
    number("distance", area.width / TECHNICAL_LIMITS.maxLoaderRepeats, area.width);
  } else {
    if (type === "swing") {
      number("from", -360, 360);
      number("to", -360, 360);
    } else if (type === "shift") {
      number("x", -area.width, area.width);
      number("y", -area.height, area.height);
    } else {
      number("from", 0, 1);
    }
    number("phase", 0, 1);
    const { minFlashInterval } = TECHNICAL_LIMITS;
    if (
      (type === "fade" || type === "trail") &&
      shortestCycle / (motion.times as number) < minFlashInterval
    ) {
      invalid(
        `${path}.times`,
        `flashes more than three times a second at the shortest duration; one flash must take at least ${minFlashInterval} ms`,
      );
    }
  }
}

/**
 * Validate an unknown value against the loader contract and return it typed.
 * Throws {@link KbachKhmerError} describing the first problem found.
 *
 * Every shape must lie inside the drawing area where it is drawn. A movement
 * may carry it over the edge, where the SVG cuts it off.
 */
export function validateLoaderAsset(value: unknown): LoaderAsset {
  const asset = expectObject(value, "asset");

  if (asset.schemaVersion !== LOADER_SCHEMA_VERSION) {
    throw new KbachKhmerError(
      "UNSUPPORTED_SCHEMA_VERSION",
      "asset.schemaVersion",
      `schema version ${JSON.stringify(asset.schemaVersion)} is not supported; this engine supports loader version ${LOADER_SCHEMA_VERSION}`,
    );
  }

  expectKind(asset, "loader");
  expectKeys(asset, "asset", [
    "schemaVersion",
    "kind",
    "id",
    "revision",
    "label",
    "area",
    "parts",
    "duration",
    "color",
    "size",
    "provenance",
    "review",
  ]);

  validateIdentity(asset);

  const limits = TECHNICAL_LIMITS;
  const area = expectObject(asset.area, "asset.area");
  expectKeys(area, "asset.area", ["width", "height"]);
  const width = expectFinite(area.width, "asset.area.width");
  const height = expectFinite(area.height, "asset.area.height");
  for (const [v, p] of [
    [width, "asset.area.width"],
    [height, "asset.area.height"],
  ] as const) {
    if (v <= 0 || v > limits.maxRepeatUnitDimension) {
      invalid(p, `must be greater than 0 and at most ${limits.maxRepeatUnitDimension}`);
    }
  }

  const duration = validateRange(
    asset.duration,
    "asset.duration",
    limits.minLoaderDuration,
    limits.maxLoaderDuration,
  );

  const { parts } = asset;
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > limits.maxLoaderParts) {
    invalid("asset.parts", `must contain between 1 and ${limits.maxLoaderParts} parts`);
  }
  parts.forEach((raw: unknown, i) => {
    const path = `asset.parts[${i}]`;
    const part = expectObject(raw, path);
    expectKeys(part, path, ["shapes", "step", "motions"]);
    validateShapes(part.shapes, width, height, "drawing area", `${path}.shapes`);
    if (typeof part.step !== "boolean") invalid(`${path}.step`, "must be true or false");
    const { motions } = part;
    if (!Array.isArray(motions) || motions.length > limits.maxLoaderMotions) {
      invalid(`${path}.motions`, `must be an array of at most ${limits.maxLoaderMotions} motions`);
    }
    motions.forEach((motion: unknown, j) =>
      validateMotion(motion, `${path}.motions[${j}]`, { width, height }, duration.min),
    );
  });
  const typed = value as LoaderAsset;
  // The limits for one drawing hold for all the parts together.
  const all = typed.parts.flatMap(({ shapes }) => shapes);
  validateShapes(all, width, height, "drawing area", "asset.parts");
  if (typed.parts.every(({ motions }) => motions.length === 0)) {
    invalid("asset.parts", "must include a part that moves");
  }
  if (typed.parts.filter(({ step }) => step).length === 1) {
    invalid("asset.parts", "must have no progress steps, or at least two");
  }

  validateColor(asset.color);
  validateRange(asset.size, "asset.size", limits.minLoaderSize, limits.maxLoaderSize);
  validateProvenanceAndReview(asset);

  return typed;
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
