import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StudioNav } from "../../components/workflow/StudioNav";

export const metadata: Metadata = {
  title: { default: "Studio", template: "%s · Studio · KhmerCanvas" },
  robots: { index: false, follow: false },
};

/**
 * The submission workflow, backed by the KhmerCanvas API. There is no
 * authentication in this stage: the studio is for local development only.
 */
export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-5 pt-3 pb-24 sm:pt-6">
      <StudioNav />
      <div>{children}</div>
    </div>
  );
}
