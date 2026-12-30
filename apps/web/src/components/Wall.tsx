"use client";

import { Link } from "./Link";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { DEFAULT_COLOR, inkTheme, shownInk } from "../lib/artwork";
import { assetHref } from "../lib/playground-link";

/** The color chosen for the whole wall. */
const WallColor = createContext(DEFAULT_COLOR);

export const useWallColor = (): string => useContext(WallColor);

/** Links to pieces inside keep this color. */
export function WallColorScope({
  color,
  children,
}: {
  readonly color: string;
  readonly children: ReactNode;
}) {
  return <WallColor.Provider value={color}>{children}</WallColor.Provider>;
}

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

/**
 * Everything inside is drawn in one color, on a ground where that color shows.
 * In the dark theme a dark color is shown lighter.
 */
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
        data-theme={inkTheme(color)}
        data-drawings={drawings || undefined}
        data-still={still || undefined}
        onPointerOver={(event) => {
          if (event.pointerType !== "touch") loadLines(event.target);
        }}
        onFocus={(event) => loadLines(event.target)}
        style={{ "--art-ink": shownInk(color) } as CSSProperties}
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
  label,
  children,
}: {
  readonly id: string;
  readonly search: string;
  readonly className?: string;
  /** What the link is called when it holds no text. */
  readonly label?: string;
  readonly children: ReactNode;
}) {
  const color = useWallColor();
  return (
    <Link
      href={assetHref(id, search, color === DEFAULT_COLOR ? null : color)}
      className={className}
      aria-label={label}
      title={label}
    >
      {children}
    </Link>
  );
}
