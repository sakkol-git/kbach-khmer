import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "../../../components/Link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense, cache } from "react";
import { preload } from "react-dom";
import { ClientMessages } from "../../../components/ClientMessages";
import { PublicApiError } from "../../../components/PublicApiError";
import { StatePage } from "../../../components/StateMessage";
import { buttonClass } from "../../../components/ui";
import type { ApiErrorCode } from "../../../lib/api/client";
import { getPublicAsset, publicFailure } from "../../../lib/api/public";
import {
  displayName,
  filtersFromParams,
  filtersToSearch,
  type CatalogEntry,
} from "../../../lib/catalog";
import { pieceFile } from "../../../lib/artwork";
import { neighborsOf } from "../../../lib/neighbors";
import { packageExportFromSource } from "../../../lib/studies";
import { studyEntry } from "../../../lib/study-entries";
import { AssetBreadcrumb, AssetRecord, AssetTitle, type AssetSlots } from "./AssetDetail";
import { AssetLoading } from "./AssetLoading";
import { IconPlayground } from "./IconPlayground";
import { IconPlaygroundFromParams } from "./IconPlaygroundFromParams";
import { LoaderPlayground, LoaderPlaygroundFromParams } from "./LoaderPlayground";
import { MORE_COUNT, MorePieces, Steps, StepsLoading } from "./Neighbors";
import { Playground } from "./Playground";
import { PlaygroundFromParams } from "./PlaygroundFromParams";

interface AssetPageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
  readonly params: Promise<{ id: string }>;
}

/**
 * Rendered on every request. The ID is looked up in the API's public endpoint,
 * uncached, so a newly published asset or revision is visible on reload without
 * a rebuild. A study the API does not have, or cannot return, comes from the
 * package.
 *
 * Not prerendered with `generateStaticParams`: Next.js then renders unknown
 * IDs as static pages too, and a request-time API lookup fails there
 * (DYNAMIC_SERVER_USAGE in production).
 */
export const dynamic = "force-dynamic";

type Lookup =
  | { kind: "found"; entry: CatalogEntry }
  | { kind: "missing" }
  | { kind: "error"; code: ApiErrorCode; message: string };

/** One API request per page render, shared by the metadata and the page. */
const lookup = cache(async (id: string): Promise<Lookup> => {
  try {
    const entry = (await getPublicAsset(id)) ?? studyEntry(id);
    return entry ? { kind: "found", entry } : { kind: "missing" };
  } catch (error) {
    const study = studyEntry(id);
    if (study) return { kind: "found", entry: study };
    return { kind: "error", ...publicFailure(error) };
  }
});

export async function generateMetadata({ params }: AssetPageProps): Promise<Metadata> {
  const { id } = await params;
  const found = await lookup(id);
  if (found.kind === "found") {
    const { name } = displayName(found.entry, await getLocale());
    return { title: name, description: found.entry.summary };
  }
  const t = await getTranslations("asset");
  // An error page must not replace the asset in search results.
  return {
    title: found.kind === "missing" ? t("notFound") : t("unavailable.title"),
    robots: { index: false },
  };
}

/**
 * Someone who opens the address sees the empty layout while the API answers. A link on this site
 * waits instead, so the artwork can move from its card to this page. So does a request that is not
 * from a browser window, such as a search engine's: a missing asset must answer with status 404.
 */
export default async function AssetPage(props: AssetPageProps) {
  const opened = (await headers()).get("sec-fetch-dest") === "document";
  if (!opened) return Asset(props);
  return (
    <Suspense fallback={<AssetLoading />}>
      <Asset {...props} />
    </Suspense>
  );
}

async function Asset({ params, searchParams }: AssetPageProps) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  const filters = filtersFromParams(query);
  const search = filtersToSearch(filters);
  const catalogHref = "/catalog" + search;
  const { id } = await params;
  const found = await lookup(id);
  if (found.kind === "missing") notFound();
  if (found.kind === "error") {
    const t = await getTranslations("asset.unavailable");
    return (
      <StatePage title={t("title")}>
        <p>{t("text")}</p>
        <p>{t("unknown", { id })}</p>
        <PublicApiError code={found.code} message={found.message}>
          <Link href={catalogHref} className={buttonClass("secondary")}>
            {t("back")}
          </Link>
        </PublicApiError>
      </StatePage>
    );
  }
  const { entry } = found;
  // As the style sheet asks for it. A loader is drawn into the page instead.
  if (entry.kind !== "loader") {
    preload(pieceFile(entry, "drawing.svg"), { as: "image", crossOrigin: "anonymous" });
  }
  // Not waited for: the page does not depend on the pieces around it.
  const near = neighborsOf(entry, filters, MORE_COUNT[entry.kind]);
  const slots: AssetSlots = {
    breadcrumb: (
      <div className="flex min-w-0 items-center gap-2">
        <AssetBreadcrumb entry={entry} catalogHref={catalogHref} />
        <Suspense fallback={<StepsLoading />}>
          <Steps near={near} search={search} />
        </Suspense>
      </div>
    ),
    more: (
      <Suspense fallback={null}>
        <MorePieces entry={entry} near={near} search={search} />
      </Suspense>
    ),
    title: <AssetTitle entry={entry} />,
    record: <AssetRecord entry={entry} />,
    packageExport: packageExportFromSource(entry.publication?.sourceSha256),
  };
  return (
    <ClientMessages also={["asset", "catalog"]}>
      {entry.kind === "icon" ? (
        <Suspense fallback={<IconPlayground entry={entry} slots={slots} />}>
          <IconPlaygroundFromParams entry={entry} slots={slots} />
        </Suspense>
      ) : entry.kind === "loader" ? (
        <Suspense fallback={<LoaderPlayground entry={entry} slots={slots} />}>
          <LoaderPlaygroundFromParams entry={entry} slots={slots} />
        </Suspense>
      ) : (
        <Suspense fallback={<Playground entry={entry} slots={slots} />}>
          <PlaygroundFromParams entry={entry} slots={slots} />
        </Suspense>
      )}
    </ClientMessages>
  );
}
