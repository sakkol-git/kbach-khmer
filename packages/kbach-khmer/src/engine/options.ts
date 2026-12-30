/** Option parsing shared by every render function. */
import { KbachKhmerError } from "./errors.js";
import { isHexColor } from "./validate.js";

/** Longest accepted `label` option, in characters. */
const MAX_LABEL_LENGTH = 200;

export type UnknownRecord = Record<string, unknown>;

export function readOptions(value: unknown, allowed: readonly string[]): UnknownRecord {
  if (value === undefined) return {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new KbachKhmerError("INVALID_OPTION", "options", "must be an object");
  }
  const record = value as UnknownRecord;
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      throw new KbachKhmerError(
        "UNKNOWN_OPTION",
        `options.${key}`,
        `is not a supported option; supported options are ${allowed.join(", ")}`,
      );
    }
  }
  return record;
}

export function resolveColor(
  asset: { readonly color: { readonly default: string } },
  value: unknown,
): string {
  const color = value === undefined ? asset.color.default : value;
  if (!isHexColor(color)) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.color",
      `must be a hex color in #RRGGBB format (for example "#8B5E34"); received ${JSON.stringify(color)}`,
    );
  }
  return color.toLowerCase();
}

/** A whole number within the range that an asset declares, or the asset's default. */
export function resolveWhole(
  value: unknown,
  option: string,
  range: { readonly default: number; readonly min: number; readonly max: number },
  unit: string,
  owner: string,
): number {
  const number = value === undefined ? range.default : value;
  if (typeof number !== "number" || !Number.isInteger(number)) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      `options.${option}`,
      `must be a whole number of ${unit}; received ${String(number)}`,
    );
  }
  if (number < range.min || number > range.max) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      `options.${option}`,
      `must be between ${range.min} and ${range.max} ${unit} for ${owner}; received ${number}`,
    );
  }
  return number;
}

export function resolveLabel(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new KbachKhmerError("INVALID_OPTION", "options.label", "must be a non-empty string");
  }
  if (value.length > MAX_LABEL_LENGTH) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.label",
      `must be at most ${MAX_LABEL_LENGTH} characters`,
    );
  }
  return value.trim();
}
