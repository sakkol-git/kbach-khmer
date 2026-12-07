"use client";

import { useSearchParams } from "next/navigation";
import { filtersFromParams } from "../../lib/catalog";
import { CatalogView } from "./CatalogView";

/** Starts the catalog from the filters in the URL (e.g. a shared link). */
export function CatalogFromParams() {
  const params = useSearchParams();
  return <CatalogView initial={filtersFromParams(params)} />;
}
