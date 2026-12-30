"use client";

import { useSearchParams } from "next/navigation";
import type { BorderEntry, PatternEntry } from "../../../lib/catalog";
import { colorFromParams, sizeFromParams } from "../../../lib/playground-link";
import type { AssetSlots } from "./AssetDetail";
import { Playground } from "./Playground";

/** Starts the playground from a color in the URL (`?color=rrggbb`), e.g. from the homepage. */
export function PlaygroundFromParams({
  entry,
  slots,
}: {
  readonly entry: BorderEntry | PatternEntry;
  readonly slots: AssetSlots;
}) {
  const params = useSearchParams();
  return (
    <Playground
      entry={entry}
      slots={slots}
      initialColor={colorFromParams(params)}
      initialSize={sizeFromParams(params, entry)}
    />
  );
}
