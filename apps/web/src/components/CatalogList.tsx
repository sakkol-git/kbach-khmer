import { useLocale, useTranslations } from "next-intl";
import { ViewTransition, type CSSProperties } from "react";
import { QuickPreview } from "./QuickPreview";
import { cx } from "./ui";
import { WallLink } from "./Wall";
import {
  entryRepeat,
  inheritedMask,
  maskLayout,
  patternUnit,
  pieceFile,
  wallImages,
} from "../lib/artwork";
import {
  artTransition,
  displayName,
  isAiStudy,
  isBorderEntry,
  isCulturallyReviewed,
  REVIEWED_KEY,
  isIconEntry,
  isLoaderEntry,
  isPackageStudy,
  isPatternEntry,
  plainName,
  type BorderEntry,
  type CatalogEntry,
  type IconEntry,
  type LoaderEntry,
  type PatternEntry,
} from "../lib/catalog";

/** Icon sizes shown at actual size below the large drawing. */
const ACTUAL_SIZES = [16, 24, 32] as const;

/** The proportions of a repeat unit, for the style sheet. */
function unitStyle(entry: CatalogEntry): CSSProperties | undefined {
  if (entry.kind === "pattern") return patternUnit(entry.asset.repeatUnit);
  if (entry.kind !== "border") return undefined;
  const { width, height } = entry.asset.repeatUnit;
  return { "--unit": height / width } as CSSProperties;
}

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
  const moves = entry.kind === "loader";
  const repeat = entryRepeat(entry);
  return (
    <ViewTransition name={artTransition(entry.id)} share="art" default="none">
      <div
        className={`piece-art ${className}`}
        role="img"
        aria-label={label}
        style={unitStyle(entry)}
      >
        <div
          className={cx("piece-finished", moves && "piece-moving")}
          style={moves ? maskLayout(repeat) : inheritedMask(repeat)}
        />
        <div className="piece-drawing" style={maskLayout(repeat)} />
      </div>
    </ViewTransition>
  );
}

/** The message that says what a piece is and whether it was reviewed. */
function kindKey(entry: CatalogEntry) {
  const kind = entry.kind === "icon" ? entry.asset.purpose : entry.kind;
  if (isPackageStudy(entry)) return `entry.${kind}.study` as const;
  if (!isCulturallyReviewed(entry)) return `entry.${kind}.none` as const;
  return `entry.${kind}.${REVIEWED_KEY === "review.demo" ? "demo" : "verified"}` as const;
}

interface PieceProps<T extends CatalogEntry> {
  readonly entry: T;
  readonly search: string;
  /** The page already says what all its pieces are. */
  readonly quiet: boolean;
}

function Name({ entry, search, quiet }: PieceProps<CatalogEntry>) {
  const t = useTranslations("catalog");
  const { name, lang } = displayName(entry, useLocale());
  const other = lang === "km" ? plainName(entry.nameEn) : entry.nameKm;
  return (
    <div className="min-w-0">
      <h3 className="text-subheading font-medium" lang={lang}>
        {/* The link covers the whole entry; the quick preview button sits above it. */}
        <WallLink
          id={entry.id}
          search={search}
          className="text-fg no-underline after:absolute after:inset-0 hover:no-underline"
        >
          {name}
        </WallLink>
      </h3>
      {other && (
        <p lang={lang === "km" ? "en" : "km"} className="text-subheading">
          {other}
        </p>
      )}
      {!quiet && (
        <p className="text-small text-fg-muted">
          {isAiStudy(entry) && !isPackageStudy(entry) && `${t("preview.study")} · `}
          {t(kindKey(entry))}
        </p>
      )}
    </div>
  );
}

function Preview({ entry, search }: { readonly entry: CatalogEntry; readonly search: string }) {
  const t = useTranslations("catalog");
  const kind = isAiStudy(entry) ? t("preview.study") : t("preview.published");
  const review = isCulturallyReviewed(entry) ? t(REVIEWED_KEY) : t("review.none");
  return (
    <QuickPreview
      id={entry.id}
      name={displayName(entry, useLocale()).name}
      file={pieceFile(entry, "preview.svg")}
      isIcon={entry.kind === "icon"}
      status={`${kind} · ${review}`}
      reuseTerms={entry.reuseTerms}
      search={search}
    />
  );
}

function BorderRow({ entry, search, quiet }: PieceProps<BorderEntry>) {
  const t = useTranslations("catalog");
  const { name } = displayName(entry, useLocale());
  return (
    <li className="border-row" data-piece style={wallImages(entry)}>
      <Artwork entry={entry} label={t("borderArt", { name })} className="border-row-art" />
      <div className="container-page flex items-center justify-between gap-4">
        <Name entry={entry} search={search} quiet={quiet} />
        <Preview entry={entry} search={search} />
      </div>
    </li>
  );
}

function PatternTile({ entry, search, quiet }: PieceProps<PatternEntry>) {
  const t = useTranslations("catalog");
  const { name } = displayName(entry, useLocale());
  return (
    <li className="pattern-tile" data-piece style={wallImages(entry)}>
      <Artwork entry={entry} label={t("patternArt", { name })} className="pattern-tile-art" />
      <div className="flex items-center justify-between gap-4 px-gutter">
        <Name entry={entry} search={search} quiet={quiet} />
        <Preview entry={entry} search={search} />
      </div>
    </li>
  );
}

function IconTile({ entry, search, quiet }: PieceProps<IconEntry>) {
  const t = useTranslations("catalog");
  const { name } = displayName(entry, useLocale());
  return (
    <li className="icon-tile" data-piece style={wallImages(entry)}>
      <Artwork entry={entry} label={t("iconArt", { name })} className="icon-tile-art" />
      <div className="mb-6 flex items-end justify-center gap-4" aria-hidden="true">
        {ACTUAL_SIZES.map((size) => (
          <span key={size} style={{ width: size, height: size, ...inheritedMask("once") }} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-4">
        <Name entry={entry} search={search} quiet={quiet} />
        <Preview entry={entry} search={search} />
      </div>
    </li>
  );
}

function LoaderTile({ entry, search, quiet }: PieceProps<LoaderEntry>) {
  const t = useTranslations("catalog");
  const { name } = displayName(entry, useLocale());
  return (
    <li className="icon-tile" data-piece style={wallImages(entry)}>
      <Artwork entry={entry} label={t("loaderArt", { name })} className="loader-tile-art" />
      <div className="flex items-center justify-between gap-4">
        <Name entry={entry} search={search} quiet={quiet} />
        <Preview entry={entry} search={search} />
      </div>
    </li>
  );
}

/**
 * Catalog entries: borders by the width of the page or half of it, then
 * patterns, icons and loaders in a grid.
 */
export function CatalogList({
  entries,
  search,
  quiet = false,
}: {
  readonly entries: readonly CatalogEntry[];
  readonly search: string;
  /** The page says what all these pieces are, so each one shows only its name. */
  readonly quiet?: boolean;
}) {
  const borders = entries.filter(isBorderEntry);
  const patterns = entries.filter(isPatternEntry);
  const icons = entries.filter(isIconEntry);
  const loaders = entries.filter(isLoaderEntry);
  const t = useTranslations("catalog.category");
  return (
    <>
      {borders.length > 0 && (
        <section aria-labelledby="borders-title">
          <h2 id="borders-title" className="sr-only">
            {t("border")}
          </h2>
          <ul className="border-rows">
            {borders.map((entry) => (
              <BorderRow key={entry.id} entry={entry} search={search} quiet={quiet} />
            ))}
          </ul>
        </section>
      )}
      {patterns.length > 0 && (
        <section aria-labelledby="patterns-title">
          <h2 id="patterns-title" className="sr-only">
            {t("pattern")}
          </h2>
          <ul className="pattern-tiles">
            {patterns.map((entry) => (
              <PatternTile key={entry.id} entry={entry} search={search} quiet={quiet} />
            ))}
          </ul>
        </section>
      )}
      {icons.length > 0 && (
        <section aria-labelledby="icons-title">
          <h2 id="icons-title" className="sr-only">
            {t("icon")}
          </h2>
          <ul className="icon-tiles">
            {icons.map((entry) => (
              <IconTile key={entry.id} entry={entry} search={search} quiet={quiet} />
            ))}
          </ul>
        </section>
      )}
      {loaders.length > 0 && (
        <section aria-labelledby="loaders-title">
          <h2 id="loaders-title" className="sr-only">
            {t("loader")}
          </h2>
          <ul className="icon-tiles">
            {loaders.map((entry) => (
              <LoaderTile key={entry.id} entry={entry} search={search} quiet={quiet} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
