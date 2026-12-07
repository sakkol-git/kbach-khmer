import type { CSSProperties } from "react";
import Link from "next/link";
import { renderBorder, type BorderRender } from "kbach-khmer";
import type { CatalogEntry } from "../lib/catalog";
import { StatusBadge } from "./StatusBadge";
import { badgeClass } from "./ui";

/** Height of the magnified motif on a card, in CSS pixels. */
const MOTIF_HEIGHT = 72;

/**
 * Draws the rendered tile as a mask filled with the text color. Every card
 * then shows its shape in the same ink, in either theme, so assets are told
 * apart by form rather than by their default colors.
 */
function inkStyle(render: BorderRender, extra: CSSProperties): CSSProperties {
  return {
    backgroundColor: "currentColor",
    maskImage: render.backgroundImage,
    WebkitMaskImage: render.backgroundImage,
    ...extra,
  };
}

/** Catalog card. The whole card is one link; its preview has a text alternative. */
export function AssetCard({ entry }: { readonly entry: CatalogEntry }) {
  const render = renderBorder(entry.asset, { motifSize: entry.asset.motifSize.default });
  const zoom = MOTIF_HEIGHT / render.tileHeight;

  return (
    <li className="relative grid grid-rows-[auto_1fr] overflow-hidden rounded-lg border border-border bg-surface-raised shadow-sm transition-[border-color,box-shadow,transform] duration-(--duration-fast) ease-out focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-bg hover:-translate-y-px hover:border-border-control hover:shadow-md">
      <div
        className="grid gap-5 border-b border-border-subtle bg-canvas px-5 pt-7 pb-5 text-fg"
        role="img"
        aria-label={`${entry.nameEn}: one motif magnified, and the border repeated at actual size`}
      >
        <div
          className="mx-auto"
          style={inkStyle(render, {
            width: `${render.tileWidth * zoom}px`,
            height: `${MOTIF_HEIGHT}px`,
            maskSize: "100% 100%",
            WebkitMaskSize: "100% 100%",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          })}
        />
        {/* Fixed-height row, so cards line up whatever each border's height. */}
        <div className="grid h-6 content-center">
          <div
            style={inkStyle(render, {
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
      <div className="grid content-start gap-2 px-5 pt-4 pb-5">
        <h2 className="text-lg">
          <Link
            href={`/assets/${entry.id}`}
            className="text-fg no-underline after:absolute after:inset-0 after:content-[''] hover:no-underline focus-visible:ring-0 focus-visible:ring-offset-0"
          >
            {entry.nameEn}
          </Link>
        </h2>
        {entry.nameKm ? (
          <p className="text-sm" lang="km">
            {entry.nameKm}
          </p>
        ) : null}
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted">
          <span>Border</span>
          {entry.isDevelopmentFixture ? (
            <span className={`${badgeClass("warning")} ml-auto`}>Development fixture</span>
          ) : (
            <span className="ml-auto">
              <StatusBadge status={entry.asset.review.status} />
            </span>
          )}
        </p>
      </div>
    </li>
  );
}
