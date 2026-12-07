import Link from "next/link";
import { renderBorder } from "kbach-khmer";
import type { CatalogEntry } from "../lib/catalog";
import { borderStyle } from "./BorderStrip";
import { StatusBadge } from "./StatusBadge";

/** Catalog card. The whole card is one link; its preview has a text alternative. */
export function AssetCard({ entry }: { readonly entry: CatalogEntry }) {
  const render = renderBorder(entry.asset, { motifSize: entry.asset.motifSize.default });
  return (
    <li className="asset-card">
      <div className="asset-card__preview canvas">
        <div
          className="ornament"
          style={borderStyle(render)}
          role="img"
          aria-label={`Preview of ${entry.nameEn}, repeated horizontally`}
        />
      </div>
      <div className="asset-card__body">
        <h2 className="asset-card__title">
          <Link href={`/assets/${entry.id}`} className="asset-card__link">
            {entry.nameEn}
          </Link>
        </h2>
        <p className="asset-card__km">
          {entry.nameKm ? (
            <span lang="km">{entry.nameKm}</span>
          ) : (
            <span className="muted">Khmer name: not assigned</span>
          )}
        </p>
        <p className="asset-card__meta">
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
