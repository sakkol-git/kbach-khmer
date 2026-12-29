/** Machine-readable error categories thrown by the library. */
export type KbachKhmerErrorCode =
  /** The asset definition is malformed or violates the schema. */
  | "INVALID_ASSET"
  /** The asset declares a schema version this engine does not support. */
  | "UNSUPPORTED_SCHEMA_VERSION"
  /** An option value is missing, of the wrong type or outside its allowed range. */
  | "INVALID_OPTION"
  /** The options object contains a key the function does not support. */
  | "UNKNOWN_OPTION"
  /** The export would exceed `TECHNICAL_LIMITS.maxExportBytes`. */
  | "EXPORT_TOO_LARGE";

/**
 * Error thrown for invalid assets and options. `path` names the offending
 * field, for example `"options.color"` or `"asset.shapes[2].points"`.
 */
export class KbachKhmerError extends Error {
  readonly code: KbachKhmerErrorCode;
  readonly path: string;

  constructor(code: KbachKhmerErrorCode, path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = "KbachKhmerError";
    this.code = code;
    this.path = path;
  }
}
