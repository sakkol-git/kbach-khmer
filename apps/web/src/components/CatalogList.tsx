import { ViewTransition, type CSSProperties } from "react";
import { QuickPreview } from "./QuickPreview";
import { WallLink } from "./Wall";
import { inheritedMask, maskLayout, pieceFile, wallImages } from "../lib/artwork";
import {
  artTransition,
  CATEGORY_SINGULAR,
  PURPOSE_LABEL,
  isBorderEntry,
  isCulturallyReviewed,
  REVIEWED_TEXT,
  isIconEntry,
  isPackageStudy,
  type BorderEntry,
  type CatalogEntry,
  type IconEntry,
} from "../lib/catalog";

/** Icon sizes shown at actual size below the large drawing. */
const ACTUAL_SIZES = [16, 24, 32] as const;

/** The finished artwork, with its drawing on top for pointing at it or showing every drawing. */
function Artwork({
  entry,
  label,
  className,
}: {
  readonly entry: CatalogEntry;
  readonly label: string;
  readonly className: string;
}) {
  const unit = entry.asset.kind === "icon" ? null : entry.asset.repeatUnit;
  return (
    <ViewTransition name={artTransition(entry.id)} share="art" default="none">
      <div
        className={`piece-art ${className}`}
        role="img"
        aria-label={label}
        style={unit ? ({ "--unit": unit.height / unit.width } as CSSProperties) : undefined}
      >
        <div className="piece-finished" style={inheritedMask(entry.kind === "border")} />
        <div className="piece-drawing" style={maskLayout(entry.kind === "border")} />
      </div>
    </ViewTransition>
  );
}

function kindText(entry: CatalogEntry): string {
  const kind =
    entry.kind === "icon"
      ? `${CATEGORY_SINGULAR.icon}, ${PURPOSE_LABEL[entry.asset.purpose].toLowerCase()}`
      : CATEGORY_SINGULAR.border;
  if (isPackageStudy(entry)) return `${kind}, AI-drawn study, not reviewed`;
  return isCulturallyReviewed(entry)
    ? `${kind}, ${REVIEWED_TEXT.toLowerCase()}`
    : `${kind}, no cultural review`;
}

function Name({ entry, search }: { readonly entry: CatalogEntry; readonly search: string }) {
  return (
    <div className="min-w-0">
      <h3 className="text-subheading font-medium">
        {/* The link covers the whole entry; the quick preview button sits above it. */}
        <WallLink
          id={entry.id}
          search={search}
          className="text-fg no-underline after:absolute after:inset-0 hover:no-underline"
        >
          {entry.nameEn}
        </WallLink>
      </h3>
      {entry.nameKm && (
        <p lang="km" className="text-subheading">
          {entry.nameKm}
        </p>
      )}
      <p className="text-small text-fg-muted">{kindText(entry)}</p>
    </div>
  );
}

function Preview({ entry, search }: { readonly entry: CatalogEntry; readonly search: string }) {
  const kind = isPackageStudy(entry) ? "AI-drawn study" : "Published artwork";
  const review = isCulturallyReviewed(entry) ? REVIEWED_TEXT : "No cultural review";
  return (
    <QuickPreview
      name={entry.nameEn}
      file={pieceFile(entry, "preview.svg")}
      isIcon={entry.kind === "icon"}
      status={`${kind} · ${review}`}
      reuseTerms={entry.reuseTerms}
      href={`/assets/${entry.id}${search}`}
    />
  );
}

function BorderRow({ entry, search }: { readonly entry: BorderEntry; readonly search: string }) {
  return (
    <li className="border-row" data-piece style={wallImages(entry)}>
      <Artwork
        entry={entry}
        label={`${entry.nameEn}, repeated and enlarged`}
        className="border-row-art"
      />
      <div className="container-page flex items-center justify-between gap-4">
        <Name entry={entry} search={search} />
        <Preview entry={entry} search={search} />
      </div>
    </li>
  );
}

function IconTile({ entry, search }: { readonly entry: IconEntry; readonly search: string }) {
  return (
    <li className="icon-tile" data-piece style={wallImages(entry)}>
      <Artwork entry={entry} label={`${entry.nameEn}, enlarged`} className="icon-tile-art" />
      <div className="mb-6 flex items-end justify-center gap-4" aria-hidden="true">
        {ACTUAL_SIZES.map((size) => (
          <span key={size} style={{ width: size, height: size, ...inheritedMask(false) }} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-4">
        <Name entry={entry} search={search} />
        <Preview entry={entry} search={search} />
      </div>
    </li>
  );
}

/** Catalog entries: borders by the width of the page or half of it, then icons in a grid. */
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
          <ul className="border-rows">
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
