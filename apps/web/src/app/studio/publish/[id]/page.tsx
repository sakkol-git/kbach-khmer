import { PublishAsset } from "../PublishScreens";

export const metadata = { title: "Publish" };

export default async function PublishAssetPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PublishAsset key={id} id={id} />;
}
