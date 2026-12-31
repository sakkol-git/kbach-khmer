/**
 * The package's loading animations with their full records. Like the studies,
 * an AI drew them and no specialist has reviewed them, so every page that
 * shows one must say so. Only server code imports this file: a page sends the
 * browser the few definitions it needs.
 */
import { renderLoader, type LoaderAsset } from "kbach-khmer";
import records from "kbach-khmer/loaders.json";
import { candleLoader } from "kbach-khmer/loaders/candle-loader";
import { cartWheelLoader } from "kbach-khmer/loaders/cart-wheel-loader";
import { kramaLoader } from "kbach-khmer/loaders/krama-loader";
import { lotusBloomLoader } from "kbach-khmer/loaders/lotus-bloom-loader";
import { lotusBudsLoader } from "kbach-khmer/loaders/lotus-buds-loader";
import { nagaLoader } from "kbach-khmer/loaders/naga-loader";
import { petalRingLoader } from "kbach-khmer/loaders/petal-ring-loader";
import { racingBoatLoader } from "kbach-khmer/loaders/racing-boat-loader";
import { rosetteLoader } from "kbach-khmer/loaders/rosette-loader";
import { vineLoader } from "kbach-khmer/loaders/vine-loader";
import { DEFAULT_COLOR } from "./artwork";
import type { LoaderSample } from "./live-example";

const DEFINITIONS: readonly LoaderAsset[] = [
  petalRingLoader,
  lotusBloomLoader,
  rosetteLoader,
  kramaLoader,
  cartWheelLoader,
  candleLoader,
  lotusBudsLoader,
  racingBoatLoader,
  nagaLoader,
  vineLoader,
];

export interface Loader {
  readonly record: (typeof records.loaders)[number];
  readonly asset: LoaderAsset;
}

export const LOADERS: readonly Loader[] = records.loaders.map((record) => {
  const asset = DEFINITIONS.find(({ id }) => id === record.id);
  if (!asset) throw new Error(`No loader definition for ${record.id}.`);
  return { record, asset };
});

/** The loader made from exactly this SVG file, if the package has one. */
export function packageLoaderFromSource(sha256: string | undefined): Loader["record"] | null {
  return records.loaders.find(({ sourceSha256 }) => sourceSha256 === sha256) ?? null;
}

/** A loader's SVG file at its default size, in the color the website starts with, by file name. */
export function loaderFile(file: string): string | null {
  const loader = LOADERS.find(({ asset }) => `${asset.id}.svg` === file);
  return loader ? renderLoader(loader.asset, { color: DEFAULT_COLOR }).svg : null;
}

/** Loaders for a live docs example, without the record it does not show. */
export function loaderSamples(...ids: readonly string[]): LoaderSample[] {
  return ids.map((id) => {
    const loader = LOADERS.find(({ asset }) => asset.id === id);
    if (!loader) throw new Error(`The package has no loader ${id}.`);
    const { nameEn, importPath, exportName } = loader.record;
    return { kind: "loader", nameEn, importPath, exportName, asset: loader.asset };
  });
}
