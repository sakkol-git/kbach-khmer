import type { CSSProperties, ReactNode } from "react";
import { renderDrawing, type Drawing } from "kbach-khmer";
import { maskLayout } from "../lib/artwork";
import { cx } from "./ui";

/** Bars, diamonds and dots. Plain decoration: not Khmer artwork, and not an asset. */
const TILE: Drawing = {
  width: 48,
  height: 16,
  shapes: [
    { type: "rect", x: 0, y: 0, width: 48, height: 1.5 },
    { type: "rect", x: 0, y: 14.5, width: 48, height: 1.5 },
    {
      type: "polygon",
      points: [
        [24, 3],
        [30, 8],
        [24, 13],
        [18, 8],
      ],
    },
    {
      type: "polygon",
      points: [
        [0, 3],
        [6, 8],
        [0, 13],
      ],
    },
    {
      type: "polygon",
      points: [
        [48, 3],
        [48, 13],
        [42, 8],
      ],
    },
    { type: "circle", cx: 12, cy: 8, r: 1.5 },
    { type: "circle", cx: 36, cy: 8, r: 1.5 },
  ],
};
const TILE_IMAGE = renderDrawing(TILE, { color: "#000000" }).dataUrl;

/**
 * A plain pattern with one tile left out, drawn as its construction
 * lines. It marks pages and lists that have nothing to show.
 */
export function MissingTile({ className }: { readonly className?: string }) {
  const { width, height } = TILE;
  const strip = (side: "left" | "right"): CSSProperties => ({
    ...maskLayout("row"),
    maskImage: TILE_IMAGE,
    WebkitMaskImage: TILE_IMAGE,
    maskPosition: side,
    WebkitMaskPosition: side,
  });
  return (
    <div className={cx("flex w-full overflow-hidden", className)} aria-hidden="true">
      <div className="flex-1" style={strip("right")} />
      <svg
        className="h-full flex-none text-fg-muted"
        viewBox={`0 0 ${width} ${height}`}
        fill="none"
        stroke="currentColor"
        strokeDasharray="4 4"
      >
        <path
          vectorEffect="non-scaling-stroke"
          d={`M0 0H${width}V${height}H0ZM0 0L${width} ${height}M${width} 0L0 ${height}M${width / 2} 0V${height}M0 ${height / 2}H${width}`}
        />
      </svg>
      <div className="flex-1" style={strip("left")} />
    </div>
  );
}

/** Nothing to show, inside a page or list: what happened and the next step. */
export function StateMessage({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="grid justify-items-start gap-6 border-t border-border-subtle py-12">
      <MissingTile className="h-12 max-w-sm" />
      <div className="grid max-w-sm justify-items-start gap-4 text-fg-muted">
        <h2 className="text-fg">{title}</h2>
        {children}
      </div>
    </section>
  );
}

/** A whole page with nothing to show: not found, or failed to load. */
export function StatePage({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-10 py-12 sm:gap-16 sm:py-20">
      <MissingTile className="h-20 sm:h-24 lg:h-32" />
      <div className="container-page">
        <div className="grid max-w-md justify-items-start gap-5 text-subheading text-fg-muted">
          <h1 className="text-fg">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
