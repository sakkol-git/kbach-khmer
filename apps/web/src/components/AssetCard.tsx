import Link from "next/link";
import { renderBorder } from "kbach-khmer";
import type { CatalogEntry } from "../lib/catalog";
import { BorderStrip } from "./BorderStrip";
import { StatusBadge } from "./StatusBadge";

/** Catalog card. The whole card is one link; its preview has a text alternative. */
export function AssetCard({ entry }: { readonly entry: CatalogEntry }) {
  const render = renderBorder(entry.asset, { motifSize: entry.asset.motifSize.default });
  return (
    <li className="relative grid grid-rows-[auto_1fr] overflow-hidden rounded-lg border border-border bg-surface-raised shadow-sm transition-[border-color,box-shadow,transform] duration-(--duration-fast) ease-out focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-bg hover:-translate-y-px hover:border-border-control hover:shadow-md">
      <div className="grid min-h-35 content-center border-b border-border-subtle bg-canvas py-6">
        <BorderStrip render={render} label={`Preview of ${entry.nameEn}, repeated horizontally`} />
      </div>
      <div className="grid content-start gap-2 px-5 pt-4 pb-5">
        <h2 className="text-lg">
          <Link
            href={`/assets/${entry.id}`}
            className="text-fg no-underline after:absolute after:inset-0 after:content-[''] hover:no-underline focus-visible:ring-0 focus-visible:ring-offset-0"
          >
            {entry.nameEn}
          </Link>
        </h2>
        <p className="text-sm">
          {entry.nameKm ? (
            <span lang="km">{entry.nameKm}</span>
          ) : (
            <span className="text-fg-muted">Khmer name: not assigned</span>
          )}
        </p>
        <p className="flex flex-wrap gap-2 text-sm text-fg-muted">
          <span>Border</span>
          <span aria-hidden="true">·</span>
          <span>
            Revision <code>{entry.asset.revision}</code>
          </span>
        </p>
        <StatusBadge status={entry.asset.review.status} fixture={entry.isDevelopmentFixture} />
      </div>
    </li>
  );
}
