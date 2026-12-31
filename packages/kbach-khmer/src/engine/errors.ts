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

/** A value as an error shows it. Text is in quotes, so `"96"` does not look like the number 96. */
export function shown(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "function") return "a function";
  if (typeof value === "object" && value !== null) {
    return Array.isArray(value) ? "an array" : "an object";
  }
  return String(value);
}
