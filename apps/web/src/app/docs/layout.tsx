import type { ReactNode } from "react";
import { ClientMessages } from "../../components/ClientMessages";
import { DocsNav } from "./Contents";

export default function DocsLayout({ children }: { readonly children: ReactNode }) {
  return (
    <ClientMessages also={["docsNav"]}>
      <div className="docs container-page">
        <DocsNav />
        {children}
      </div>
    </ClientMessages>
  );
}
