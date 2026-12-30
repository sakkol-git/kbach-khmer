/**
 * Versioned data contract for a horizontal repeating border asset.
 *
 * Asset definitions are plain data. The engine validates them before use, so
 * definitions coming from untyped JavaScript or JSON are checked at runtime as
 * well as by TypeScript.
 */

/** The only asset schema version this release of the engine understands. */
export const BORDER_SCHEMA_VERSION = 1;

/**
 * Narrow geometry vocabulary for schema version 1.
 *
 * All coordinates are in the repeat unit's user space (origin at the top-left,
 * x to the right, y down). Every shape is filled with the asset's single
 * foreground color. Arbitrary SVG markup is deliberately not accepted.
 */
export type BorderShape =
  | {
      readonly type: "rect";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }
  | {
      readonly type: "polygon";
      /** At least three `[x, y]` points. The polygon is closed automatically. */
      readonly points: readonly (readonly [number, number])[];
    }
  | {
      readonly type: "circle";
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
    }
  | {
      readonly type: "outline";
      /**
       * One or more closed lines made of straight and curved segments. At
       * least one must be solid; a hole must lie inside a solid contour, and
       * contours should not cross each other.
       */
      readonly contours: readonly OutlineContour[];
    };

/**
 * One step along a contour, from where the previous one ended:
 *
 * - `["L", x, y]`: a straight line to (x, y).
 * - `["C", x1, y1, x2, y2, x, y]`: a cubic Bézier curve to (x, y) with the
 *   control points (x1, y1) and (x2, y2).
 *
 * This is structured data, not SVG path syntax, which stays unaccepted.
 */
export type OutlineSegment =
  readonly ["L", number, number] | readonly ["C", number, number, number, number, number, number];

/** A closed line. It returns to `start` automatically. Its direction does not matter. */
export interface OutlineContour {
  readonly start: readonly [number, number];
  readonly segments: readonly OutlineSegment[];
  /** `true` cuts this area out of the outline; `false` fills it. */
  readonly hole: boolean;
}

/**
 * Plain geometry with no asset record around it: a drawing area of
 * `width` × `height` user units (viewBox `0 0 width height`) and the shapes
 * inside it. Authoring tools use it for artwork that is not a package asset
 * yet, such as an imported, unreviewed draft. It carries no identity,
 * provenance or review status.
 */
export interface Drawing {
  readonly width: number;
  readonly height: number;
  readonly shapes: readonly BorderShape[];
}

/** Where an asset definition came from. */
export type AssetProvenance =
  | {
      /**
       * Geometry created by the engineering team only to exercise the software.
       * It is not Khmer artwork, has no reviewed name or meaning, and must not
       * be presented as part of an approved collection.
       */
      readonly kind: "development-fixture";
      readonly author: string;
      readonly note: string;
    }
  | {
      /**
       * Released in the package from a culturally approved catalog
       * publication, by `scripts/release-assets.mjs`.
       */
      readonly kind: "release-snapshot";
      /** The first package version with this revision, e.g. `kbach-khmer@0.1.0`. */
      readonly releaseManifest: string;
      readonly note: string;
    }
  | {
      /**
       * Published to the website catalog by the API after the submission
       * workflow's reviews. Not part of any package release. The catalog
       * records the cultural review beside the definition, so assets with
       * this provenance are always `"not-reviewed"`.
       */
      readonly kind: "catalog-publication";
      /** The publication record: `<application id>/r<revision number>`. */
      readonly publication: string;
      /** Lowercase hex SHA-256 of the original uploaded SVG file. */
      readonly sourceSha256: string;
      /** When the revision was published, as an ISO 8601 UTC timestamp. */
      readonly publishedAt: string;
      readonly note: string;
    };

/** Technical record of the asset's review state. Not a cultural judgement by itself. */
export type AssetReviewStatus = "not-reviewed" | "approved";

export interface HorizontalBorderAsset {
  readonly schemaVersion: typeof BORDER_SCHEMA_VERSION;
  readonly kind: "horizontal-border";
  /** Stable machine identifier, kept across revisions. Lowercase kebab-case. */
  readonly id: string;
  /** Identifier of this exact geometry and metadata revision. */
  readonly revision: string;
  /** Plain technical label for developers. Not a reviewed Khmer or English name. */
  readonly label: string;
  /**
   * Size of one repeat unit in user units. The SVG viewBox of a single tile is
   * `0 0 width height`, and tiles join edge to edge horizontally.
   */
  readonly repeatUnit: { readonly width: number; readonly height: number };
  readonly shapes: readonly BorderShape[];
  /** The single editable color slot. */
  readonly color: { readonly default: string };
  /**
   * Supported motif sizes. Motif size is the rendered width of ONE repeat unit
   * in CSS pixels; the height follows from the repeat unit's aspect ratio.
   */
  readonly motifSize: { readonly default: number; readonly min: number; readonly max: number };
  readonly provenance: AssetProvenance;
  readonly review: { readonly status: AssetReviewStatus };
}

/** The only pattern schema version this release of the engine understands. */
export const PATTERN_SCHEMA_VERSION = 1;

/**
 * A single-color pattern that repeats both sideways and downwards, to fill a
 * surface. This is the difference from a border, which repeats sideways only:
 * a border has a top and a bottom, and a pattern has neither.
 *
 * The same motif may exist as both. They are separate assets, because the
 * edge lines of a border become stripes when it is stacked in rows.
 */
export interface RepeatingPatternAsset {
  readonly schemaVersion: typeof PATTERN_SCHEMA_VERSION;
  readonly kind: "repeating-pattern";
  /** Stable machine identifier, kept across revisions. Lowercase kebab-case. */
  readonly id: string;
  /** Identifier of this exact geometry and metadata revision. */
  readonly revision: string;
  /** Plain technical label for developers. Not a reviewed Khmer or English name. */
  readonly label: string;
  /**
   * Size of one repeat unit in user units. The SVG viewBox of a single tile is
   * `0 0 width height`. Tiles join on all four edges: left to right and top to
   * bottom.
   */
  readonly repeatUnit: { readonly width: number; readonly height: number };
  readonly shapes: readonly BorderShape[];
  /** The single editable color slot. */
  readonly color: { readonly default: string };
  /** Supported motif sizes, as for a border: the rendered width of ONE repeat unit. */
  readonly motifSize: { readonly default: number; readonly min: number; readonly max: number };
  readonly provenance: AssetProvenance;
  readonly review: { readonly status: AssetReviewStatus };
}

/** The only icon schema version this release of the engine understands. */
export const ICON_SCHEMA_VERSION = 1;

/**
 * Icons use the same narrow geometry vocabulary as borders: rectangles,
 * polygons, circles and outlines, all filled with one color, in the icon's
 * square grid.
 */
export type IconShape = BorderShape;

/**
 * What an icon is for. The distinction decides how it must be used:
 *
 * - `"functional"`: communicates an action or object in an interface (for
 *   example open, read, settings). It needs an accessible name wherever it is
 *   the only content of a control.
 * - `"decorative"`: a visual or cultural symbol that adds character but no
 *   meaning a user needs. It should be hidden from assistive technology.
 */
export type IconPurpose = "functional" | "decorative";

/**
 * A single-color icon drawn on a square grid. Unlike a border it never
 * repeats: one definition renders one standalone, square SVG.
 */
export interface IconAsset {
  readonly schemaVersion: typeof ICON_SCHEMA_VERSION;
  readonly kind: "icon";
  /** Stable machine identifier, kept across revisions. Lowercase kebab-case. */
  readonly id: string;
  /** Identifier of this exact geometry and metadata revision. */
  readonly revision: string;
  /** Plain technical label for developers. Not a reviewed Khmer or English name. */
  readonly label: string;
  /**
   * Side of the square drawing grid in user units. The SVG viewBox is
   * `0 0 grid grid`, and every shape must lie inside it.
   */
  readonly grid: number;
  readonly shapes: readonly IconShape[];
  readonly purpose: IconPurpose;
  /** The single editable color slot. */
  readonly color: { readonly default: string };
  /**
   * Supported rendered sizes: the width and height of the square icon in CSS
   * pixels. `min` should be the smallest size at which the drawing was
   * reviewed as legible.
   */
  readonly size: { readonly default: number; readonly min: number; readonly max: number };
  readonly provenance: AssetProvenance;
  readonly review: { readonly status: AssetReviewStatus };
}

/** The only loader schema version this release of the engine understands. */
export const LOADER_SCHEMA_VERSION = 1;

/**
 * How one part of a loader moves. A small fixed list instead of CSS or SVG
 * animation markup, so a definition stays plain data that can be checked.
 *
 * Positions and distances are in the loader's user units, angles in degrees,
 * clockwise. `phase` (0 to 1) is how far into the movement the part starts, so
 * equal parts with different phases make a wave. `times` is how many times the
 * movement happens in one cycle of the loader.
 */
export type LoaderMotion =
  | {
      /** Turns steadily around `center`: whole turns per cycle, negative for the other way. */
      readonly type: "turn";
      readonly center: readonly [number, number];
      readonly turns: number;
    }
  | {
      /**
       * Moves sideways without end. The part is one repeat of a pattern, drawn
       * from x = 0 to `distance`, and it is repeated over the whole width.
       * It moves on by one repeat, `times` times per cycle.
       */
      readonly type: "run";
      readonly direction: "left" | "right";
      readonly distance: number;
      readonly times: number;
    }
  | ({
      /** Turns around `center` from one angle to another and back. */
      readonly type: "swing";
      readonly center: readonly [number, number];
      readonly from: number;
      readonly to: number;
    } & LoaderTiming)
  | ({
      /** Grows from the scale `from` (0 to 1) to its drawn size and back, around `center`. */
      readonly type: "grow";
      readonly center: readonly [number, number];
      readonly from: number;
    } & LoaderTiming)
  | ({
      /** Moves away by (x, y) and back. */
      readonly type: "shift";
      readonly x: number;
      readonly y: number;
    } & LoaderTiming)
  | ({
      /** Goes from the opacity `from` (0 to 1) to solid and back. */
      readonly type: "fade";
      readonly from: number;
    } & LoaderTiming)
  | ({
      /** Turns solid at once, then fades to the opacity `from`: a light that passes by. */
      readonly type: "trail";
      readonly from: number;
    } & LoaderTiming);

export interface LoaderTiming {
  readonly phase: number;
  readonly times: number;
}

/** Shapes that move together. */
export interface LoaderPart {
  readonly shapes: readonly BorderShape[];
  /**
   * `true` when this part is one step of progress. With a progress value, the
   * steps turn solid one after the other, in the order of `parts`.
   */
  readonly step: boolean;
  /** Applied together, the first one innermost. Empty for a part that stays still. */
  readonly motions: readonly LoaderMotion[];
}

/**
 * A single-color loading animation. The drawing without any movement must be
 * complete: it is what people see who asked for less motion.
 */
export interface LoaderAsset {
  readonly schemaVersion: typeof LOADER_SCHEMA_VERSION;
  readonly kind: "loader";
  /** Stable machine identifier, kept across revisions. Lowercase kebab-case. */
  readonly id: string;
  /** Identifier of this exact geometry, movement and metadata revision. */
  readonly revision: string;
  /** Plain technical label for developers. Not a reviewed Khmer or English name. */
  readonly label: string;
  /** The drawing area in user units. The SVG viewBox is `0 0 width height`. */
  readonly area: { readonly width: number; readonly height: number };
  readonly parts: readonly LoaderPart[];
  /** Length of one cycle in milliseconds. */
  readonly duration: { readonly default: number; readonly min: number; readonly max: number };
  /** The single editable color slot. */
  readonly color: { readonly default: string };
  /** Supported rendered widths in CSS pixels. The height follows from the area. */
  readonly size: { readonly default: number; readonly min: number; readonly max: number };
  readonly provenance: AssetProvenance;
  readonly review: { readonly status: AssetReviewStatus };
}

/**
 * Provisional technical limits. They protect memory and output size and are
 * NOT cultural or design rules. An asset may declare a narrower motif range.
 */
export const TECHNICAL_LIMITS = Object.freeze({
  /** Smallest repeat-unit width the engine will render, in CSS pixels. */
  minMotifSize: 4,
  /** Largest repeat-unit width the engine will render, in CSS pixels. */
  maxMotifSize: 512,
  /** Largest standalone export width or height, in pixels. */
  maxExportDimension: 8192,
  /**
   * Largest SVG file `exportBorderSvg` or `exportPatternSvg` writes, in bytes. A detailed motif
   * repeated thousands of times would otherwise produce a file that browsers
   * and drawing programs struggle to open.
   */
  maxExportBytes: 5_000_000,
  /** Largest repeat-unit dimension accepted in an asset definition, in user units. */
  maxRepeatUnitDimension: 10000,
  /** Largest number of shapes in one repeat unit. */
  maxShapes: 256,
  /** Largest number of points in one polygon. */
  maxPolygonPoints: 256,
  /** Largest number of contours in one outline. */
  maxOutlineContours: 256,
  /** Largest number of outline segments in one drawing, over all its outlines. */
  maxOutlineSegments: 4096,
  /**
   * How far an outline may pass the edge of its drawing area, in user units.
   * Coordinates are rounded to four decimals, which moves a curve that touches
   * the edge by at most 0.00005. This is below the renderer's precision.
   */
  outlineEdgeTolerance: 6e-5,
  /** Largest length of `id`, `revision` and `label` strings. */
  maxIdentifierLength: 128,
  /** Smallest icon size the engine will render, in CSS pixels. */
  minIconSize: 8,
  /** Largest icon size the engine will render, in CSS pixels. */
  maxIconSize: 1024,
  /** Largest icon grid accepted in an asset definition, in user units. */
  maxIconGrid: 1000,
  /** Largest number of separately moving parts in one loader. */
  maxLoaderParts: 64,
  /** Largest number of motions on one part. */
  maxLoaderMotions: 4,
  /** Largest number of times a running part repeats over the width. */
  maxLoaderRepeats: 64,
  /** Smallest loader width the engine will render, in CSS pixels. */
  minLoaderSize: 8,
  /** Largest loader width the engine will render, in CSS pixels. */
  maxLoaderSize: 2048,
  /** Shortest cycle the engine will render, in milliseconds. */
  minLoaderDuration: 400,
  /** Longest cycle the engine will render, in milliseconds. */
  maxLoaderDuration: 60000,
  /**
   * Shortest time between two flashes of one part, in milliseconds. It keeps
   * loaders under the three flashes a second of WCAG 2.3.1.
   */
  minFlashInterval: 334,
});
