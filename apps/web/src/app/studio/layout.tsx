import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DEMO_WORKFLOW_ENABLED } from "../../lib/workflow/flag";

export const metadata: Metadata = {
  title: { default: "Studio (demo)", template: "%s · Studio (demo) · KhmerCanvas" },
  robots: { index: false, follow: false },
};

/** Studio screens exist only when the local workflow demonstration is enabled. */
export default function StudioLayout({ children }: { children: ReactNode }) {
  if (!DEMO_WORKFLOW_ENABLED) notFound();
  return <div className="container-page pt-6 pb-24 sm:pt-10">{children}</div>;
}
