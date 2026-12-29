import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StudioGate } from "../../components/workflow/StudioGate";

export const metadata: Metadata = {
  title: { default: "Studio", template: "%s · Studio · KhmerCanvas" },
  robots: { index: false, follow: false },
};

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-5 pt-3 pb-24 sm:pt-6">
      <StudioGate>{children}</StudioGate>
    </div>
  );
}
