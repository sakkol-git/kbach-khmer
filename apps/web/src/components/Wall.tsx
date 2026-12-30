"use client";

import Link from "next/link";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_COLOR, stageTheme } from "../lib/artwork";
import { assetHref } from "../lib/playground-link";

/** The color chosen for the whole wall. */
const WallColor = createContext(DEFAULT_COLOR);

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
  still = false,
  children,
}: {
  readonly color: string;
  /** Show every piece as a drawing, not only the one pointed at. */
  readonly drawings?: boolean;
  /** Hold every loader still. */
  readonly still?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <WallColor.Provider value={color}>
      <div
        className="art-theme wall"
        data-theme={stageTheme(color)}
        data-drawings={drawings || undefined}
        data-still={still || undefined}
        onPointerOver={(event) => {
          if (event.pointerType !== "touch") loadLines(event.target);
        }}
        onFocus={(event) => loadLines(event.target)}
        style={{ "--art-ink": color } as CSSProperties}
      >
        {children}
      </div>
    </WallColor.Provider>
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
    <Link
      href={assetHref(id, search, color === DEFAULT_COLOR ? null : color)}
      className={className}
    >
      {children}
    </Link>
  );
}
