"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { renderBorder } from "kbach-khmer";
import type { CatalogEntry } from "../lib/catalog";
import { playgroundHref } from "../lib/playground-link";
import { BorderStrip } from "./BorderStrip";
import { CANVAS, CARD, badgeClass, buttonClass, cx } from "./ui";

/** Swatches for the demo. Plain color names only; they carry no cultural meaning. */
const SWATCHES = [
  { name: "Brown", color: "#8b5e34" },
  { name: "Red", color: "#b03a2e" },
  { name: "Gold", color: "#b7862b" },
  { name: "Blue", color: "#2f4b7c" },
  { name: "Green", color: "#3d5a3a" },
] as const;

const DEMO_MOTIF_SIZE = 56;

/**
 * Homepage specimen: one fixture border framing an illustrative page heading.
 * A visitor picks a color, then opens the same asset in the playground with
 * that color already applied (`?color=rrggbb`).
 */
export function HeroDemo({ entry }: { readonly entry: CatalogEntry }) {
  const ids = useId();
  const [color, setColor] = useState(entry.asset.color.default.toLowerCase());
  const render = useMemo(
    () => renderBorder(entry.asset, { color, motifSize: DEMO_MOTIF_SIZE }),
    [entry.asset, color],
  );
  const isSwatch = SWATCHES.some((swatch) => swatch.color === color);

  return (
    <figure className={cx(CARD, "m-0 grid min-w-0 overflow-hidden")} aria-labelledby={`${ids}-cap`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-3 font-mono text-xs text-fg-muted sm:px-5">
        <span>
          Specimen · <span className="text-fg">{entry.asset.id}</span>
        </span>
        <span className={cx(badgeClass("warning"), "font-sans")}>Development fixture</span>
      </div>

      <div className={cx(CANVAS, "m-3 rounded-lg p-3 sm:m-4 sm:p-5")}>
        {/* Illustrative interface: placeholder text, not a real event or organization. */}
        <div className="overflow-hidden rounded-md border border-border bg-surface-raised shadow-md">
          <BorderStrip
            render={render}
            label={`${entry.nameEn} in ${color}, framing a sample heading`}
          />
          <div className="grid gap-2 px-5 py-6 text-center sm:px-8 sm:py-9" aria-hidden="true">
            <span className="font-mono text-xs tracking-[0.18em] text-fg-muted uppercase">
              Sample event page
            </span>
            <span className="text-2xl leading-tight font-bold tracking-tight text-fg sm:text-3xl">
              Your event title
            </span>
            <span className="text-sm text-fg-muted">Date · Venue · Placeholder text</span>
          </div>
          <BorderStrip render={render} />
        </div>
      </div>

      <div className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span id={`${ids}-label`} className="text-sm font-semibold">
            Try a color
          </span>
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-labelledby={`${ids}-label`}
          >
            {SWATCHES.map((swatch) => (
              <button
                key={swatch.color}
                type="button"
                className="grid size-9 cursor-pointer place-items-center rounded-full border border-border-control bg-bg p-0 aria-pressed:border-2 aria-pressed:border-fg"
                aria-pressed={color === swatch.color}
                onClick={() => setColor(swatch.color)}
              >
                <span className="size-6 rounded-full" style={{ background: swatch.color }} />
                <span className="sr-only">
                  {swatch.name} ({swatch.color})
                </span>
              </button>
            ))}
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-fg-muted">
              <input
                type="color"
                className={cx(
                  "size-9 flex-none cursor-pointer rounded-full bg-bg p-[3px]",
                  isSwatch ? "border border-border-control" : "border-2 border-fg",
                )}
                value={color}
                onChange={(event) => setColor(event.target.value.toLowerCase())}
                aria-label="Custom color"
              />
              Custom
            </label>
          </div>
          <code className="text-xs">{color}</code>
        </div>
        <Link
          href={playgroundHref(entry.id, color)}
          className={buttonClass("primary", "md", "w-full sm:w-fit")}
        >
          Open in playground with {color}
        </Link>
      </div>

      <figcaption
        id={`${ids}-cap`}
        className="border-t border-border-subtle px-4 py-3 text-xs text-fg-muted sm:px-5"
      >
        Illustrative mock-up with placeholder text; no real event is shown or endorsed. The border
        is a geometric development fixture rendered live by the library, not Khmer artwork.
      </figcaption>
    </figure>
  );
}
