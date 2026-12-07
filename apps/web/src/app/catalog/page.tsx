import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LEAD, NOTICE } from "../../components/ui";
import { DEFAULT_FILTERS } from "../../lib/catalog";
import { CatalogFromParams } from "./CatalogFromParams";
import { CatalogView } from "./CatalogView";

export const metadata: Metadata = {
  title: "Catalog",
  description:
    "Browse KhmerCanvas assets (first collection: Kbach Khmer). The catalog currently contains development fixtures only.",
};

export default function CatalogPage() {
  return (
    <div className="container-page pt-12 pb-20">
      <header className="mb-8 grid max-w-md gap-3">
        <h1>Catalog</h1>
        <p className={LEAD}>Search and preview assets, then open one to customize and export it.</p>
        <div className={NOTICE} role="note">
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
