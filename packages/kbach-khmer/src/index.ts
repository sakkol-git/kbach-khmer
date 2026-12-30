/**
 * Kbach Khmer public API.
 *
 * Importing this module has no side effects: it does not touch the DOM,
 * inject CSS, read globals or make network requests. Asset definitions are
 * imported separately from their own subpaths.
 */
export { renderBorder, exportBorderSvg } from "./engine/render.js";
export type {
  RenderBorderOptions,
  ExportBorderSvgOptions,
  BorderRender,
  BorderSvgExport,
} from "./engine/render.js";
export { renderPattern, exportPatternSvg } from "./engine/pattern.js";
export type {
  RenderPatternOptions,
  ExportPatternSvgOptions,
  PatternRender,
  PatternSvgExport,
} from "./engine/pattern.js";
export { renderIcon } from "./engine/icon.js";
export type { RenderIconOptions, IconRender } from "./engine/icon.js";
export { renderLoader } from "./engine/loader.js";
export type { RenderLoaderOptions, LoaderRender } from "./engine/loader.js";
export { renderDrawing } from "./engine/drawing.js";
export type { RenderDrawingOptions, DrawingRender } from "./engine/drawing.js";
export {
  validateBorderAsset,
  validatePatternAsset,
  validateIconAsset,
  validateLoaderAsset,
  validateDrawing,
  isHexColor,
} from "./engine/validate.js";
export { shapeBounds } from "./engine/geometry.js";
export type { ShapeBounds } from "./engine/geometry.js";
export { KbachKhmerError } from "./engine/errors.js";
export type { KbachKhmerErrorCode } from "./engine/errors.js";
export {
  BORDER_SCHEMA_VERSION,
  PATTERN_SCHEMA_VERSION,
  ICON_SCHEMA_VERSION,
  LOADER_SCHEMA_VERSION,
  TECHNICAL_LIMITS,
} from "./engine/contract.js";
export type {
  HorizontalBorderAsset,
  RepeatingPatternAsset,
  BorderShape,
  OutlineContour,
  OutlineSegment,
  AssetProvenance,
  AssetReviewStatus,
  IconAsset,
  IconShape,
  IconPurpose,
  LoaderAsset,
  LoaderPart,
  LoaderMotion,
  LoaderTiming,
  Drawing,
} from "./engine/contract.js";
