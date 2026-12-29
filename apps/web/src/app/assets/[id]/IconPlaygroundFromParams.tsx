"use client";

import { useSearchParams } from "next/navigation";
import type { IconEntry } from "../../../lib/catalog";
import { colorFromParams, sizeFromParams } from "../../../lib/playground-link";
import type { AssetSlots } from "./AssetDetail";
import { IconPlayground } from "./IconPlayground";

/** Starts the icon playground from a color in the URL (`?color=rrggbb`). */
export function IconPlaygroundFromParams({
  entry,
  slots,
}: {
  readonly entry: IconEntry;
  readonly slots: AssetSlots;
}) {
  const params = useSearchParams();
  return (
    <IconPlayground
      entry={entry}
      slots={slots}
      initialColor={colorFromParams(params)}
      initialSize={sizeFromParams(params, entry)}
    />
  );
}
