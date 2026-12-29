import type { ReactNode } from "react";
import { DocsNav } from "./Contents";

export default function DocsLayout({ children }: { readonly children: ReactNode }) {
  return (
    <div className="docs container-page">
      <DocsNav />
      {children}
    </div>
  );
}
