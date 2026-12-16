"use client";

import { Label } from "./LanguagePreview";
import Link from "next/link";
import { useState } from "react";
import { renderBorder } from "kbach-khmer";
import type { BorderEntry } from "../lib/catalog";
import { playgroundHref } from "../lib/playground-link";
import { BorderStrip } from "./BorderStrip";
import { Rosette } from "./Rosette";
import { buttonClass } from "./ui";

const SWATCHES = [
  ["Brown", "#8b5e34"],
  ["Red", "#b03a2e"],
  ["Gold", "#b7862b"],
  ["Blue", "#2f4b7c"],
  ["Green", "#326453"],
] as const;

export function HeroDemo({ entry }: { readonly entry: BorderEntry }) {
  const [color, setColor] = useState(entry.asset.color.default.toLowerCase());
  const render = renderBorder(entry.asset, { color, motifSize: 42 });
  return (
    <figure className="demo-frame">
      <div className="stationery">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 340"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 size-full"
          fill="none"
          stroke="currentColor"
        >
          {[0, 600].map((x) => (
            <g key={x} transform={x ? "translate(600) scale(-1 1)" : undefined}>
              {[0, 340].map((y) => (
                <g key={y} transform={y ? "translate(0 340) scale(1 -1)" : undefined}>
                  <path d="M-10 190Q8 74 103 54T238 -9 M-10 200Q8 80 105 60T252 -9" />
                  <path d="M40 84C12 76 18 24 66 27C103 29 98 58 130 44C106 46 103 12 66 13S6 43 12 68Q15 91 40 84Z" />
                  <path d="M43 82C22 70 45 35 64 51C78 63 55 78 51 64Q51 57 59 61M12 54Q-6 25 29 7Q10 27 15 43M68 12Q89 -9 131 12Q103 4 94 18M13 113Q-3 88 -15 90" />
                  <path d="M12 137C30 172 26 190 6 200C30 175 4 174 12 137M144 45Q198 26 228 4Q205 41 144 45Z" />
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                    <path
                      key={i}
                      transform={`translate(5 173) rotate(${i * 10})`}
                      d="M0 0 Q-17 -48 0 -73 Q17 -48 0 0Z M0 -9V-54"
                    />
                  ))}
                </g>
              ))}
            </g>
          ))}
        </svg>
        <div className="invitation">
          <BorderStrip
            render={render}
            label={`${entry.nameEn} in ${color}, framing an example invitation`}
          />
          <div aria-hidden="true" className="grid justify-items-center gap-2 py-5 sm:py-7">
            <Rosette className="size-10 sm:size-14" />
            <p className="text-xs font-medium tracking-[.22em] uppercase">An invitation</p>
            <p className="display-type">Garden gathering</p>
          </div>
          <BorderStrip render={render} />
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div role="group" aria-label="Sample border color" className="flex items-center gap-1">
          {SWATCHES.map(([name, value]) => (
            <button
              type="button"
              className="swatch"
              key={value}
              aria-label={name + " " + value}
              title={name}
              aria-pressed={value === color}
              onClick={() => setColor(value)}
            >
              <span style={{ background: value }} />
            </button>
          ))}
          <label className="swatch relative" title="Custom color">
            <input
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              type="color"
              aria-label="Custom color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
            <span className="color-wheel" />
          </label>
        </div>
        <Link
          href={playgroundHref(entry.id, color)}
          className={buttonClass("secondary", "md", "max-sm:w-full")}
        >
          <Label id="Customize border" /> <span aria-hidden="true">↗</span>
        </Link>
      </figcaption>
    </figure>
  );
}
