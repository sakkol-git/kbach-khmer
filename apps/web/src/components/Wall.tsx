"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { stageTheme } from "../lib/artwork";
import { assetHref } from "../lib/playground-link";
import { ColorPresets } from "./ColorPresets";

import { COLOR_INPUT, SEGMENT_ITEM, SEGMENT_TRACK, buttonClass } from "./ui";

/** The color chosen for the whole wall, or `null` for the page's own ink. */
const WallColor = createContext<string | null>(null);

/**
 * Loads the lines of the piece that holds `target`, then lets globals.css show
 * them. Until then the piece keeps its finished look.
 */
function loadLines(target: EventTarget) {
  const piece = target instanceof Element ? target.closest<HTMLElement>("[data-piece]") : null;
  if (!piece || piece.dataset.lines) return;
  const file = /url\("(.+)"\)/.exec(piece.style.getPropertyValue("--lines"))?.[1];
  if (!file) return;
  piece.dataset.lines = "loading";
  const image = new Image();
  // As a mask is requested, so the mask finds this image already loaded.
  image.crossOrigin = "anonymous";
  image.onload = () => {
    piece.dataset.lines = "ready";
  };
  image.onerror = () => {
    delete piece.dataset.lines;
  };
  image.src = file;
}

/** Everything inside is drawn in one color, on a ground where that color shows. */
export function WallSurface({
  color,
  drawings = false,
  children,
}: {
  readonly color: string | null;
  /** Show every piece as a drawing, not only the one pointed at. */
  readonly drawings?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <WallColor.Provider value={color}>
      <div
        className="art-theme wall"
        data-theme={color ? stageTheme(color) : undefined}
        data-drawings={drawings || undefined}
        onPointerOver={(event) => {
          if (event.pointerType !== "touch") loadLines(event.target);
        }}
        onFocus={(event) => loadLines(event.target)}
        style={color ? ({ "--art-ink": color } as CSSProperties) : undefined}
      >
        {children}
      </div>
    </WallColor.Provider>
  );
}

/** The catalog wall with its controls: one color, and finished or drawing, for every piece. */
export function Wall({
  summary,
  children,
}: {
  readonly summary: ReactNode;
  readonly children: ReactNode;
}) {
  const [color, setColor] = useState<string | null>(null);
  const t = useTranslations("catalog.wall");
  const [drawings, setDrawings] = useState(false);
  return (
    <>
      <div className="container-page flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4">
        <div className="text-small text-fg-muted">{summary}</div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 max-sm:w-full">
          <div role="group" aria-label={t("show")} className={SEGMENT_TRACK}>
            {([false, true] as const).map((value) => (
              <button
                key={String(value)}
                type="button"
                className={SEGMENT_ITEM}
                aria-pressed={drawings === value}
                onClick={() => setDrawings(value)}
              >
                {value ? t("drawing") : t("finished")}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 max-sm:w-full">
            <ColorPresets
              color={color ?? ""}
              onPick={setColor}
              className="flex-1 sm:w-72 sm:flex-none"
            />
            <input
              type="color"
              className={COLOR_INPUT}
              value={color ?? "#262626"}
              onChange={(event) => setColor(event.target.value)}
              aria-label={t("color")}
            />
            <button
              type="button"
              className={buttonClass("ghost", "standard", "px-2!")}
              disabled={color === null}
              onClick={() => setColor(null)}
            >
              {t("reset")}
            </button>
          </div>
        </div>
      </div>
      <WallSurface color={color} drawings={drawings}>
        {children}
      </WallSurface>
    </>
  );
}

/** A link to a piece that keeps the wall's color. */
export function WallLink({
  id,
  search,
  className,
  children,
}: {
  readonly id: string;
  readonly search: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const color = useContext(WallColor);
  return (
    <Link href={assetHref(id, search, color)} className={className}>
      {children}
    </Link>
  );
}
