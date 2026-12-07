"use client";

import { useSearchParams } from "next/navigation";
import type { CatalogEntry } from "../../../lib/catalog";
import { colorFromParams } from "../../../lib/playground-link";
import { Playground } from "./Playground";

/** Starts the playground from a color in the URL (`?color=rrggbb`), e.g. from the homepage. */
export function PlaygroundFromParams({ entry }: { readonly entry: CatalogEntry }) {
  const params = useSearchParams();
  return <Playground entry={entry} initialColor={colorFromParams(params)} />;
}
