import { studioTitle } from "../../title";
import { CulturalReviewAsset } from "../CulturalReviewScreens";

export const generateMetadata = studioTitle("culturalReview");

export default async function CulturalReviewAssetPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CulturalReviewAsset key={id} id={id} />;
}
