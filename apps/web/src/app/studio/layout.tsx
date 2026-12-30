import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ClientMessages } from "../../components/ClientMessages";
import { StudioGate } from "../../components/workflow/StudioGate";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("studio.title");
  const studio = t("overview");
  return {
    title: { default: studio, template: `%s · ${studio} · KhmerCanvas` },
    robots: { index: false, follow: false },
  };
}

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid container-page max-w-xl grid-cols-[minmax(0,1fr)] gap-6 pt-3 pb-24 sm:gap-8 sm:pt-4">
      <ClientMessages also={["catalog", "workflow", "studio", "designer", "review", "svgImport"]}>
        <StudioGate>{children}</StudioGate>
      </ClientMessages>
    </div>
  );
}
