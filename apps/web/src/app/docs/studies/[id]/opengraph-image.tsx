import { notFound } from "next/navigation";
import { SHARE_SIZE, shareImage } from "../../../../lib/share-image";
import { findStudy } from "../../../../lib/studies";
import { studyEntry } from "../../../../lib/study-entries";

export const alt = "The artwork of this unreviewed ornament study";
export const size = SHARE_SIZE;
export const contentType = "image/png";
/** Drawn when a link is shared, so a build does not draw one for every study. */
export const dynamic = "force-dynamic";

export default async function Image({ params }: { readonly params: Promise<{ id: string }> }) {
  const { id } = await params;
  const study = findStudy(id);
  const entry = studyEntry(id);
  if (!study || !entry) notFound();
  return shareImage({
    title: entry.nameEn,
    note: "Unreviewed study",
    entry,
    color: study.record.color,
  });
}
