import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StudioHome } from "./StudioHome";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("studio.title");
  return { title: { absolute: `${t("overview")} · KhmerCanvas` } };
}

export default function StudioPage() {
  return <StudioHome />;
}
