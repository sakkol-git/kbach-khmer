import Link from "next/link";
import { QuickPreview } from "./QuickPreview";
import { inkMask } from "../lib/artwork";
import {
  CATEGORY_SINGULAR,
  PURPOSE_LABEL,
  isBorderEntry,
  isCulturallyReviewed,
  isIconEntry,
  type BorderEntry,
  type CatalogEntry,
  type IconEntry,
} from "../lib/catalog";

/** Icon sizes shown at actual size below the large drawing. */
const ACTUAL_SIZES = [16, 24, 32] as const;

/** More borders than this share rows on wide screens, so a full page stays scannable. */
const FULL_WIDTH_LIMIT = 6;

function kindText(entry: CatalogEntry): string {
  const kind =
    entry.kind === "icon"
      ? `${CATEGORY_SINGULAR.icon}, ${PURPOSE_LABEL[entry.asset.purpose].toLowerCase()}`
      : CATEGORY_SINGULAR.border;
  if (entry.isDevelopmentFixture) return `${kind} sample`;
  return isCulturallyReviewed(entry)
    ? `${kind}, culturally verified`
    : `${kind}, no cultural review`;
}

function Name({ entry, search }: { readonly entry: CatalogEntry; readonly search: string }) {
  return (
    <div className="min-w-0">
      <h3 className="text-lg font-medium tracking-[-0.015em]">
        {/* The link covers the whole entry; the quick preview button sits above it. */}
        <Link
          href={`/assets/${entry.id}${search}`}
          className="text-fg no-underline after:absolute after:inset-0 hover:text-link hover:no-underline"
        >
          {entry.nameEn}
        </Link>
      </h3>
      {entry.nameKm && (
        <p lang="km" className="text-sm">
          {entry.nameKm}
        </p>
      )}
      <p className="text-sm text-fg-muted">{kindText(entry)}</p>
    </div>
  );
}

function BorderRow({ entry, search }: { readonly entry: BorderEntry; readonly search: string }) {
  return (
    <li className="border-row">
      <div
        className="border-row-art"
        style={inkMask(entry)}
        role="img"
        aria-label={`${entry.nameEn}, repeated and enlarged`}
      />
      <div className="container-page flex items-center justify-between gap-4">
        <Name entry={entry} search={search} />
        <QuickPreview entry={entry} search={search} />
      </div>
    </li>
  );
}

function IconTile({ entry, search }: { readonly entry: IconEntry; readonly search: string }) {
  return (
    <li className="icon-tile">
      <div
        className="icon-tile-art"
        style={inkMask(entry)}
        role="img"
        aria-label={`${entry.nameEn}, enlarged`}
      />
      <div className="mb-6 flex items-end justify-center gap-4" aria-hidden="true">
        {ACTUAL_SIZES.map((size) => (
          <span key={size} style={{ width: size, height: size, ...inkMask(entry) }} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-4">
        <Name entry={entry} search={search} />
        <QuickPreview entry={entry} search={search} />
      </div>
    </li>
  );
}

/** Catalog entries: borders across the full width, then icons in a grid. */
export function CatalogList({
  entries,
  search,
}: {
  readonly entries: readonly CatalogEntry[];
  readonly search: string;
}) {
  const borders = entries.filter(isBorderEntry);
  const icons = entries.filter(isIconEntry);
  return (
    <>
      {borders.length > 0 && (
        <section aria-labelledby="borders-title">
          <h2 id="borders-title" className="sr-only">
            Borders
          </h2>
          <ul className="border-rows" data-dense={borders.length > FULL_WIDTH_LIMIT || undefined}>
            {borders.map((entry) => (
              <BorderRow key={entry.id} entry={entry} search={search} />
            ))}
          </ul>
        </section>
      )}
      {icons.length > 0 && (
        <section aria-labelledby="icons-title">
          <h2 id="icons-title" className="sr-only">
            Icons
          </h2>
          <ul className="icon-tiles">
            {icons.map((entry) => (
              <IconTile key={entry.id} entry={entry} search={search} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
