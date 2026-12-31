/** Option parsing shared by every render function. */
import {
  TECHNICAL_LIMITS,
  type HorizontalBorderAsset,
  type RepeatingPatternAsset,
} from "./contract.js";
import { KbachKhmerError } from "./errors.js";
import { isHexColor } from "./validate.js";

/** Longest accepted `label` option, in characters. */
const MAX_LABEL_LENGTH = 200;

export type UnknownRecord = Record<string, unknown>;

type RepeatingAsset = HorizontalBorderAsset | RepeatingPatternAsset;

/** A value as an error shows it. Text is in quotes, so `"96"` does not look like the number 96. */
export function shown(value: unknown): string {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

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

function resolveMotifSize(asset: RepeatingAsset, value: unknown): number {
  const size = value === undefined ? asset.motifSize.default : value;
  if (typeof size !== "number" || !Number.isFinite(size)) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.motifSize",
      `must be a finite number of CSS pixels; received ${shown(size)}`,
    );
  }
  const { min, max } = asset.motifSize;
  if (size < min || size > max) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.motifSize",
      `must be between ${min} and ${max} CSS pixels for asset "${asset.id}"; received ${size}`,
    );
  }
  return size;
}

/** A whole number of pixels for an exported file. */
export function resolveDimension(value: unknown, path: string): number {
  const max = TECHNICAL_LIMITS.maxExportDimension;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > max) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      path,
      `must be a whole number of pixels between 1 and ${max}; received ${shown(value)}`,
    );
  }
  return value;
}

/** Color and tile size of a border or a pattern. */
export function resolveTile(asset: RepeatingAsset, options: UnknownRecord) {
  const color = resolveColor(asset, options.color);
  const motifSize = resolveMotifSize(asset, options.motifSize);
  const tileWidth = motifSize;
  // Aspect ratio is preserved: height scales by the same factor as width.
  const tileHeight = (motifSize * asset.repeatUnit.height) / asset.repeatUnit.width;
  return { color, motifSize, tileWidth, tileHeight };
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
      `must be a whole number of ${unit}; received ${shown(number)}`,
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
