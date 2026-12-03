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
    };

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
       * Generated from an approved catalog release snapshot. Reserved for the
       * future publishing workflow; no such assets exist yet.
       */
      readonly kind: "release-snapshot";
      readonly releaseManifest: string;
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
  /** Largest repeat-unit dimension accepted in an asset definition, in user units. */
  maxRepeatUnitDimension: 10000,
  /** Largest number of shapes in one repeat unit. */
  maxShapes: 256,
  /** Largest number of points in one polygon. */
  maxPolygonPoints: 256,
  /** Largest length of `id`, `revision` and `label` strings. */
  maxIdentifierLength: 128,
});
