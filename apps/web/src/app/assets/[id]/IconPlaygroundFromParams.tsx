"use client";

import { useSearchParams } from "next/navigation";
import type { IconEntry } from "../../../lib/catalog";
import { colorFromParams, sizeFromParams } from "../../../lib/playground-link";
import { IconPlayground } from "./IconPlayground";

/** Starts the icon playground from a color in the URL (`?color=rrggbb`). */
export function IconPlaygroundFromParams({ entry }: { readonly entry: IconEntry }) {
  const params = useSearchParams();
  return (
    <IconPlayground
      entry={entry}
      initialColor={colorFromParams(params)}
      initialSize={sizeFromParams(params, entry)}
    />
  );
}
