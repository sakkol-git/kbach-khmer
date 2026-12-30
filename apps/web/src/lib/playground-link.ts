/**
 * Links into an asset's playground that carry a starting color, for example
 * from the homepage demo. The color travels without its "#" (`?color=8b5e34`)
 * so the link stays readable, and it is checked with the library's own
 * `isHexColor`, the same rule `renderBorder` applies.
 */
import type { CatalogEntry } from "./catalog";
import { isHexColor } from "kbach-khmer";

export const COLOR_PARAM = "color";

/** Playground URL for an asset, optionally starting from `color` (`#RRGGBB`). */
export function playgroundHref(assetId: string, color?: string): string {
  const path = `/assets/${encodeURIComponent(assetId)}`;
  if (color === undefined || !isHexColor(color)) return path;
  return `${path}?${COLOR_PARAM}=${color.slice(1).toLowerCase()}`;
}

/**
 * Starting color from URL search parameters, as lowercase `#rrggbb`, or
 * `null` when it is missing or not a valid hex color. Accepts the value with
 * or without a leading "#".
 */
export function colorFromParams(params: { get(name: string): string | null }): string | null {
  const raw = params.get(COLOR_PARAM)?.trim();
  if (!raw) return null;
  const color = raw.startsWith("#") ? raw : `#${raw}`;
  return isHexColor(color) ? color.toLowerCase() : null;
}

export const ICON_SIZE_PRESETS: readonly number[] = [16, 24, 32, 48];

/** Only accept sizes the matching editor can render. */
export function sizeFromParams(
  params: { get(name: string): string | null },
  entry: CatalogEntry,
): number {
  const icon = entry.kind === "icon";
  const bounds = "motifSize" in entry.asset ? entry.asset.motifSize : entry.asset.size;
  const value = Number(params.get("size"));
  return Number.isFinite(value) &&
    value >= bounds.min &&
    value <= bounds.max &&
    (!icon || ICON_SIZE_PRESETS.includes(value)) &&
    (entry.kind !== "loader" || Number.isInteger(value))
    ? value
    : bounds.default;
}

/** Asset page URL that keeps the catalog's search terms and a color chosen there. */
export function assetHref(assetId: string, search: string, color: string | null): string {
  const params = new URLSearchParams(search);
  if (color !== null && isHexColor(color)) params.set(COLOR_PARAM, color.slice(1).toLowerCase());
  const query = params.toString();
  return `/assets/${encodeURIComponent(assetId)}${query === "" ? "" : `?${query}`}`;
}
