import { studioTitle } from "../../title";
import { ReviewAsset } from "../ReviewScreens";

export const generateMetadata = studioTitle("review");

export default async function ReviewAssetPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReviewAsset key={id} id={id} />;
}
