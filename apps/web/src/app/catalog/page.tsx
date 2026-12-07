import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DEFAULT_FILTERS } from "../../lib/catalog";
import { CatalogFromParams } from "./CatalogFromParams";
import { CatalogView } from "./CatalogView";

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "Browse Kbach Khmer assets. The catalog currently contains development fixtures only.",
};

export default function CatalogPage() {
  return (
    <div className="container page">
      <header className="page-header">
        <h1>Catalog</h1>
        <p className="lead">Search and preview assets, then open one to customize and export it.</p>
        <div className="notice" role="note">
          <strong>Development fixtures only</strong>
          <span>
            No Khmer artwork has been reviewed yet. The assets below are geometric test patterns for
            checking the engine. <Link href="/docs#fixtures">Why fixtures?</Link>
          </span>
        </div>
      </header>
      <Suspense fallback={<CatalogView initial={DEFAULT_FILTERS} />}>
        <CatalogFromParams />
      </Suspense>
    </div>
  );
}
