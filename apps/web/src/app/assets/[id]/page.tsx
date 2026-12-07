import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CATALOG, findEntry } from "../../../lib/catalog";
import { DEMO_WORKFLOW_ENABLED } from "../../../lib/workflow/flag";
import { DEMO_ID_PREFIX } from "../../../lib/workflow/model";
import { AssetDetail } from "./AssetDetail";
import { DemoAssetView } from "./DemoAssetView";
import { IconPlayground } from "./IconPlayground";
import { IconPlaygroundFromParams } from "./IconPlaygroundFromParams";
import { Playground } from "./Playground";
import { PlaygroundFromParams } from "./PlaygroundFromParams";

interface AssetPageProps {
  readonly params: Promise<{ id: string }>;
}

/**
 * Package assets are prerendered. Other IDs are allowed through only so a
 * published demonstration icon (stored in the visitor's browser by the local
 * workflow simulation) can open by URL; everything else is a 404.
 */
export const dynamicParams = true;

export function generateStaticParams() {
  return CATALOG.map((entry) => ({ id: entry.id }));
}

function isDemoId(id: string): boolean {
  return DEMO_WORKFLOW_ENABLED && id.startsWith(DEMO_ID_PREFIX);
}

export async function generateMetadata({ params }: AssetPageProps): Promise<Metadata> {
  const { id } = await params;
  const entry = findEntry(id);
  if (entry) return { title: entry.nameEn, description: entry.summary };
  return { title: isDemoId(id) ? "Asset" : "Asset not found" };
}

export default async function AssetPage({ params }: AssetPageProps) {
  const { id } = await params;
  const entry = findEntry(id);
  if (!entry) {
    if (isDemoId(id)) return <DemoAssetView id={id} />;
    notFound();
  }
  return (
    <AssetDetail
      entry={entry}
      playground={
        entry.kind === "icon" ? (
          <Suspense fallback={<IconPlayground entry={entry} />}>
            <IconPlaygroundFromParams entry={entry} />
          </Suspense>
        ) : (
          <Suspense fallback={<Playground entry={entry} />}>
            <PlaygroundFromParams entry={entry} />
          </Suspense>
        )
      }
    />
  );
}
