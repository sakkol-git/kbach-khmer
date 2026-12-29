import { notFound } from "next/navigation";
import { DEFAULT_COLOR } from "../../../lib/artwork";
import { getPublicAsset } from "../../../lib/api/public";
import { findEntry, isCulturallyReviewed, REVIEWED_TEXT } from "../../../lib/catalog";
import { studyEntry } from "../../../lib/study-entries";
import { SHARE_SIZE, shareImage } from "../../../lib/share-image";

export const alt = "The artwork of this KhmerCanvas asset";
export const size = SHARE_SIZE;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { readonly params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entry = findEntry(id) ?? (await getPublicAsset(id).catch(() => null)) ?? studyEntry(id);
  if (!entry) notFound();
  return shareImage({
    title: entry.nameEn,
    note: entry.isDevelopmentFixture
      ? "Geometric sample"
      : isCulturallyReviewed(entry)
        ? REVIEWED_TEXT
        : "No cultural review",
    entry,
    color: DEFAULT_COLOR,
  });
}
