import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, cache } from "react";
import { PublicApiError } from "../../../components/PublicApiError";
import { StatePage } from "../../../components/StateMessage";
import { isApiError } from "../../../lib/api/client";
import { getPublicAsset } from "../../../lib/api/public";
import {
  filtersFromParams,
  filtersToSearch,
  findEntry,
  type CatalogEntry,
} from "../../../lib/catalog";
import { studyEntry } from "../../../lib/study-entries";
import {
  AssetBreadcrumb,
  AssetCredits,
  AssetRecord,
  AssetTitle,
  type AssetSlots,
} from "./AssetDetail";
import { IconPlayground } from "./IconPlayground";
import { IconPlaygroundFromParams } from "./IconPlaygroundFromParams";
import { Playground } from "./Playground";
import { PlaygroundFromParams } from "./PlaygroundFromParams";

interface AssetPageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
  readonly params: Promise<{ id: string }>;
}

/**
 * Rendered on every request. Fixtures come from the package (no API call);
 * any other ID is looked up in the API's public endpoint, uncached, so a newly
 * published asset or revision is visible on reload without a rebuild. A study
 * the API does not have, or cannot return, comes from the package.
 *
 * Not prerendered with `generateStaticParams`: Next.js then renders unknown
 * IDs as static pages too, and a request-time API lookup fails there
 * (DYNAMIC_SERVER_USAGE in production). A fixture ID always means the
 * fixture; the API also refuses such IDs.
 */
export const dynamic = "force-dynamic";

type Lookup =
  { kind: "found"; entry: CatalogEntry } | { kind: "missing" } | { kind: "error"; message: string };

/** One API request per page render, shared by the metadata and the page. */
const lookup = cache(async (id: string): Promise<Lookup> => {
  const fixture = findEntry(id);
  if (fixture) return { kind: "found", entry: fixture };
  try {
    const entry = (await getPublicAsset(id)) ?? studyEntry(id);
    return entry ? { kind: "found", entry } : { kind: "missing" };
  } catch (error) {
    const study = studyEntry(id);
    if (study) return { kind: "found", entry: study };
    return {
      kind: "error",
      message: isApiError(error) ? error.message : "The API answered unexpectedly.",
    };
  }
});

export async function generateMetadata({ params }: AssetPageProps): Promise<Metadata> {
  const { id } = await params;
  const found = await lookup(id);
  if (found.kind === "found") {
    return { title: found.entry.nameEn, description: found.entry.summary };
  }
  return { title: found.kind === "missing" ? "Asset not found" : "Asset unavailable" };
}

export default async function AssetPage({ params, searchParams }: AssetPageProps) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  const catalogHref = "/catalog" + filtersToSearch(filtersFromParams(query));
  const { id } = await params;
  const found = await lookup(id);
  if (found.kind === "missing") notFound();
  if (found.kind === "error") {
    return (
      <StatePage title="Asset unavailable">
        <p>The catalog service did not answer, so this asset cannot be shown right now.</p>
        <PublicApiError
          what="This asset"
          detail={`${found.message} Whether “${id}” is published cannot be checked right now.`}
        />
        <Link href={catalogHref} className="flex min-h-control items-center text-body">
          Back to the catalog
        </Link>
      </StatePage>
    );
  }
  const { entry } = found;
  const slots: AssetSlots = {
    breadcrumb: <AssetBreadcrumb entry={entry} catalogHref={catalogHref} />,
    title: <AssetTitle entry={entry} />,
    credits: <AssetCredits entry={entry} />,
    record: <AssetRecord entry={entry} />,
  };
  return entry.kind === "icon" ? (
    <Suspense fallback={<IconPlayground entry={entry} slots={slots} />}>
      <IconPlaygroundFromParams entry={entry} slots={slots} />
    </Suspense>
  ) : (
    <Suspense fallback={<Playground entry={entry} slots={slots} />}>
      <PlaygroundFromParams entry={entry} slots={slots} />
    </Suspense>
  );
}
