import { studioTitle } from "../../title";
import { DesignerAsset } from "../DesignerScreens";

export const generateMetadata = studioTitle("submission");

interface Props {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DesignerAssetPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const flash = query.submitted ? "submitted" : query.saved ? "saved" : null;
  return <DesignerAsset key={id} id={id} flash={flash} />;
}
