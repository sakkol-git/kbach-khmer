"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  DEFAULT_COLOR,
  borderFill,
  entryDrawing,
  floodStyle,
  inkOn,
  lineMask,
} from "../lib/artwork";
import type { BorderEntry, Exported } from "../lib/catalog";
import { playgroundHref } from "../lib/playground-link";
import { INSTALL_COMMAND, javascriptSnippet } from "../lib/snippets";
import { describeParts, drawingParts } from "../lib/drawing-view";
import { CodeBlock } from "./CodeBlock";
import { ColorPresets } from "./ColorPresets";
import { Compare } from "./Compare";
import { InUseGrid } from "./InUse";
import { Label } from "./LanguagePreview";
import { WallSurface } from "./Wall";
import { COLOR_INPUT, buttonClass } from "./ui";

/** About how tall the first border is drawn, which sets the line width of its drawing. */
const HERO_HEIGHT = 260;

/**
 * The homepage follows one border from its lines to its use, in one color the
 * visitor chooses: the hero, the layout examples, the collection and the code.
 */
export function HomeStory({
  entry,
  studyCount,
  collection,
}: {
  readonly entry: Exported<BorderEntry>;
  /** How many studies the package has. */
  readonly studyCount: number;
  /** The catalog entries, drawn in the same color. */
  readonly collection: ReactNode;
}) {
  const [color, setColor] = useState(DEFAULT_COLOR);
  const code = javascriptSnippet(entry, { color, motifSize: entry.asset.motifSize.default });
  return (
    <>
      <section
        aria-labelledby="hero-title"
        className="art-flood pb-8 sm:pb-10"
        style={floodStyle(color)}
      >
        <div className="container-page grid gap-x-16 gap-y-6 pt-8 pb-6 sm:pt-10 sm:pb-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-end">
          <div className="grid gap-3">
            {/* The collection's name. Its spelling awaits the documentation lead's check. */}
            <p lang="km" className="khmer-title text-title">
              ក្បាច់ខ្មែរ
            </p>
            <h1 id="hero-title" className="text-title">
              Khmer ornament for the web, from line to page
            </h1>
          </div>
          <div className="grid gap-5">
            <p className="text-subheading">
              Borders and icons you can recolor, download or place with code. Drag the divider to
              see how one is drawn.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/catalog" className={buttonClass("primary")}>
                <Label id="Explore assets" />
              </Link>
              <Link href="/docs" className={buttonClass("secondary")}>
                <Label id="Developer docs" />
              </Link>
            </div>
          </div>
        </div>
        <Compare
          className="hero-compare"
          start={46}
          intro
          label={`${entry.nameEn}: how much is shown as a drawing`}
          beforeLabel={<Label id="Drawing" />}
          afterLabel={<Label id="Finished" />}
          before={
            <div
              className="hero-art"
              role="img"
              aria-label={`How ${entry.nameEn} is drawn: ${describeParts(drawingParts(entryDrawing(entry).shapes))}`}
            >
              <div className="line-art" style={lineMask(entry, HERO_HEIGHT)} />
            </div>
          }
          after={
            <div
              className="hero-art"
              role="img"
              aria-label={`${entry.nameEn} finished, in ${color}`}
              style={borderFill(entry, inkOn(color))}
            />
          }
        />
        <div className="container-page flex flex-wrap items-center gap-x-8 gap-y-4 pt-4">
          <div className="flex items-center gap-2 max-sm:w-full">
            <ColorPresets color={color} onPick={setColor} className="flex-1 sm:w-72" />
            <input
              type="color"
              className={COLOR_INPUT}
              value={color}
              onChange={(event) => setColor(event.target.value)}
              aria-label="Custom color"
            />
          </div>
          <p className="text-small sm:ml-auto">
            {entry.nameEn}: an AI-drawn study, not reviewed by a Khmer specialist.
          </p>
        </div>
      </section>

      <section aria-labelledby="use-title" className="container-page py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pb-8 lg:pb-10">
          <div className="grid gap-2">
            <h2 id="use-title" className="text-title">
              <Label id="The same border, in use" />
            </h2>
            <p className="text-fg-muted">Layout examples with placeholder text, in your color.</p>
          </div>
          <Link href={playgroundHref(entry.id, color)} className={buttonClass("secondary")}>
            <Label id="Customize border" />
          </Link>
        </div>
        <InUseGrid entry={entry} color={color} />
      </section>

      <section aria-labelledby="collection-title" className="border-t border-border-subtle">
        <div className="container-page flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-16 pb-8 lg:pt-24 lg:pb-10">
          <div className="grid gap-2">
            <h2 id="collection-title" className="text-title">
              <Label id="The collection" />
            </h2>
            <p className="text-fg-muted">
              Some of the {studyCount} studies in the npm package, drawn by it on this page. An AI
              made them, and no Khmer specialist has reviewed them.
            </p>
          </div>
          <Link href="/docs/studies" className={buttonClass("secondary")}>
            See all {studyCount} studies
          </Link>
        </div>
        <WallSurface color={color}>{collection}</WallSurface>
      </section>

      <section aria-labelledby="developers-title" className="bg-surface">
        <div className="container-page grid gap-8 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div className="grid content-start justify-items-start gap-5">
            <h2 id="developers-title" className="text-title">
              <Label id="The code, in your color" />
            </h2>
            <p className="max-w-[48ch] text-subheading text-fg-muted">
              This page draws its borders and icons with our own npm package. This code draws the
              border above. The package also works with React and Vue.
            </p>
            <Link href="/docs#install" className={buttonClass("secondary")}>
              <Label id="Installation guide" />
            </Link>
          </div>
          <div className="grid min-w-0 content-start gap-4">
            <CodeBlock code={INSTALL_COMMAND} title="Terminal" label="install command" />
            <CodeBlock code={code} title="main.js" label="JavaScript example" />
          </div>
        </div>
      </section>
    </>
  );
}
