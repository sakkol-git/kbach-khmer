import type { MetadataRoute } from "next";
import { listPublicAssets } from "../lib/api/public";
import { SITE_URL } from "../lib/site";
import { STUDIES } from "../lib/studies";
import { DOCS_PAGES } from "./docs/pages";

/** Rendered on request, so a newly published asset is listed without a rebuild. */
export const dynamic = "force-dynamic";

/** The most assets the API returns at once. */
const PAGE_SIZE = 100;

async function publishedAssets(): Promise<MetadataRoute.Sitemap> {
  const first = await listPublicAssets({ page: 0, size: PAGE_SIZE });
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
      listPublicAssets({ page: index + 1, size: PAGE_SIZE }),
    ),
  );
  return [first, ...rest]
    .flatMap((page) => page.items)
    .map(({ id, publication }) => ({
      url: `${SITE_URL}/assets/${encodeURIComponent(id)}`,
      ...(publication?.publishedAt ? { lastModified: publication.publishedAt } : {}),
    }));
}

/** Every public page. Without the API, the pages that do not need it are still listed. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = [
    "/",
    "/catalog",
    ...DOCS_PAGES.map(({ href }) => href),
    ...STUDIES.map(({ record }) => `/docs/studies/${record.id}`),
  ];
  return [
    ...paths.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...(await publishedAssets().catch(() => [])),
  ];
}
