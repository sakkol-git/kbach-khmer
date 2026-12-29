import { CulturalReviewAsset } from "../CulturalReviewScreens";

export const metadata = { title: "Cultural review" };

export default async function CulturalReviewAssetPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CulturalReviewAsset key={id} id={id} />;
}
