import { ReviewAsset } from "../../ReviewScreens";

export const metadata = { title: "Review revision" };

export default async function ReviewRevisionPage({
  params,
}: {
  readonly params: Promise<{ id: string; revision: string }>;
}) {
  const { id, revision } = await params;
  const number = /^\d{1,6}$/.test(revision) ? Number(revision) : Number.NaN;
  return <ReviewAsset key={`${id}/${revision}`} id={id} revisionNumber={number} />;
}
