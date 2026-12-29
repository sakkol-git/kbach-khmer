import Link from "next/link";
import type { ReactNode } from "react";

/** How the code of a published piece works, for pieces the package does not contain. */
export function ServerCodeNote({ children }: { readonly children?: ReactNode }) {
  return (
    <p className="text-small text-fg-muted">
      Loads this piece from the catalog server and draws it with{" "}
      <Link href="/docs#install">kbach-khmer from npm</Link>. {children}
    </p>
  );
}
