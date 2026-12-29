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

/** The only icon schema version this release of the engine understands. */
export const ICON_SCHEMA_VERSION = 1;

/**
 * Icons use the same narrow geometry vocabulary as borders: rectangles,
 * polygons and circles, all filled with one color, in the icon's square grid.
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
  /** Smallest icon size the engine will render, in CSS pixels. */
  minIconSize: 8,
  /** Largest icon size the engine will render, in CSS pixels. */
  maxIconSize: 1024,
  /** Largest icon grid accepted in an asset definition, in user units. */
  maxIconGrid: 1000,
});
