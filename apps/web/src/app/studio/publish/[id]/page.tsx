import { studioTitle } from "../../title";
import { PublishAsset } from "../PublishScreens";

export const generateMetadata = studioTitle("publish");

export default async function PublishAssetPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublishAsset key={id} id={id} />;
}
