/** Option parsing shared by every render function. */
import { KbachKhmerError } from "./errors.js";
import { isHexColor } from "./validate.js";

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
