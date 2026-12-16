import { Label } from "./LanguagePreview";
import type { CSSProperties } from "react";
import Link from "next/link";
import { renderBorder, renderIcon } from "kbach-khmer";
import {
  CATEGORY_SINGULAR,
  PURPOSE_LABEL,
  type BorderEntry,
  type CatalogEntry,
  type IconEntry,
} from "../lib/catalog";
import { QuickPreview } from "./QuickPreview";
import { StatusBadge } from "./StatusBadge";
import { badgeClass } from "./ui";

/** Height of the magnified motif on a card, in CSS pixels. */
const MOTIF_HEIGHT = 58;

/** Icon sizes shown at actual size on a card. */
const CARD_ICON_SIZES = [16, 24, 32] as const;

const PREVIEW = "asset-preview";
/**
 * Draws the rendered tile as a mask filled with the text color. Every card
 * then shows its shape in the same ink, in either theme, so assets are told
 * apart by form rather than by their default colors.
 */
function inkStyle(image: string, extra: CSSProperties): CSSProperties {
  return {
    backgroundColor: "currentColor",
    maskImage: image,
    WebkitMaskImage: image,
    ...extra,
  };
}

const FIT: CSSProperties = {
  maskSize: "100% 100%",
  WebkitMaskSize: "100% 100%",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
};

function BorderPreview({ entry }: { readonly entry: BorderEntry }) {
  const render = renderBorder(entry.asset, { motifSize: entry.asset.motifSize.default });
  const zoom = MOTIF_HEIGHT / render.tileHeight;
  return (
    <div
      className={PREVIEW}
      role="img"
      aria-label={`${entry.nameEn}: one motif magnified, and the border repeated at actual size`}
    >
      <div
        className="mx-auto"
        style={inkStyle(render.backgroundImage, {
          width: `${render.tileWidth * zoom}px`,
          maxWidth: "100%",
          aspectRatio: `${render.tileWidth} / ${render.tileHeight}`,
          ...FIT,
        })}
      />
      {/* Fixed-height row, so cards line up whatever each border's height. */}
      <div className="grid h-6 content-center">
        <div
          style={inkStyle(render.backgroundImage, {
            height: render.height,
            maskSize: render.backgroundSize,
            WebkitMaskSize: render.backgroundSize,
            maskRepeat: render.backgroundRepeat,
            WebkitMaskRepeat: render.backgroundRepeat,
            maskPosition: render.backgroundPosition,
            WebkitMaskPosition: render.backgroundPosition,
          })}
        />
      </div>
    </div>
  );
}

function IconPreview({ entry }: { readonly entry: IconEntry }) {
  const large = renderIcon(entry.asset, { size: MOTIF_HEIGHT });
  return (
    <div
      className={PREVIEW}
      role="img"
      aria-label={`${entry.nameEn}: magnified, and at ${CARD_ICON_SIZES.join(", ")} pixels actual size`}
    >
      <div
        className="mx-auto"
        style={inkStyle(large.dataUrl, { width: MOTIF_HEIGHT, height: MOTIF_HEIGHT, ...FIT })}
      />
      {/* Same 24 px row height as a border card, so cards line up. */}
      <div className="flex h-8 items-end justify-center gap-2 sm:gap-4">
        {CARD_ICON_SIZES.map((size) => (
          <div
            key={size}
            style={inkStyle(renderIcon(entry.asset, { size }).dataUrl, {
              width: size,
              height: size,
              ...FIT,
            })}
          />
        ))}
      </div>
    </div>
  );
}

/** Catalog card. The whole card is one link; its preview has a text alternative. */
export function AssetCard({
  entry,
  search = "",
  heading: Heading = "h2",
}: {
  readonly entry: CatalogEntry;
  readonly search?: string;
  /** Heading level of the card title within its list. */
  readonly heading?: "h2" | "h3";
}) {
  return (
    <li className="asset-card" data-kind={entry.category}>
      {entry.kind === "icon" ? <IconPreview entry={entry} /> : <BorderPreview entry={entry} />}
      <div className="grid gap-1.5 px-3 py-4 sm:px-5">
        <Heading className="text-base [overflow-wrap:anywhere] sm:text-lg">
          <Link
            href={`/assets/${entry.id}${search}`}
            className="text-fg no-underline after:absolute after:inset-0 hover:no-underline"
          >
            {entry.nameEn}
          </Link>
        </Heading>
        {entry.nameKm && <p lang="km">{entry.nameKm}</p>}
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
          <span>
            {CATEGORY_SINGULAR[entry.category]}
            {entry.kind === "icon" && ` · ${PURPOSE_LABEL[entry.asset.purpose]}`}
          </span>
          {entry.isDevelopmentFixture ? (
            <span className={badgeClass()}>
              <Label id="Sample" />
            </span>
          ) : (
            <StatusBadge status={entry.asset.review.status} />
          )}
        </div>
      </div>
      <QuickPreview entry={entry} search={search} />
    </li>
  );
}
