"use client";

import Link from "next/link";
import { useState } from "react";
import { borderFill, stageTheme } from "../lib/artwork";
import type { BorderEntry } from "../lib/catalog";
import { playgroundHref } from "../lib/playground-link";
import { ColorPresets } from "./ColorPresets";
import { Label } from "./LanguagePreview";
import { COLOR_INPUT, buttonClass, cx } from "./ui";

/** One border across the full page width, in a color the visitor can change. */
export function HeroDemo({ entry }: { readonly entry: BorderEntry }) {
  const [color, setColor] = useState(entry.asset.color.default.toLowerCase());
  return (
    <figure className="art-theme m-0 bg-canvas" data-theme={stageTheme(color)}>
      <div className="py-10 sm:py-14">
        <div
          className="art-border"
          style={borderFill(entry, color)}
          role="img"
          aria-label={`${entry.nameEn} in ${color}, repeated and enlarged`}
        />
      </div>
      <figcaption className="container-page flex flex-wrap items-center gap-x-8 gap-y-4 pb-6">
        <span className="text-sm font-medium max-sm:w-full">{entry.nameEn}</span>
        <div className="flex items-center gap-1.5 max-sm:w-full">
          <ColorPresets color={color} onPick={setColor} className="flex-1 sm:w-72" />
          <input
            type="color"
            className={cx(COLOR_INPUT, "size-11! flex-none")}
            value={color}
            onChange={(event) => setColor(event.target.value)}
            aria-label="Custom color"
          />
        </div>
        <Link
          href={playgroundHref(entry.id, color)}
          className={buttonClass("secondary", "lg", "max-sm:w-full sm:ml-auto")}
        >
          <Label id="Customize border" />
        </Link>
      </figcaption>
    </figure>
  );
}
