"use client";

import { useLocale, useTranslations } from "next-intl";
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
import { displayName, type BorderEntry, type Exported } from "../lib/catalog";
import { playgroundHref } from "../lib/playground-link";
import { INSTALL_COMMAND, javascriptSnippet } from "../lib/snippets";
import { drawingParts } from "../lib/drawing-view";
import { CodeBlock } from "./CodeBlock";
import { ColorPresets } from "./ColorPresets";
import { Compare } from "./Compare";
import { InUseGrid } from "./InUse";
import { useDrawingSummary } from "./useDrawingSummary";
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
  const t = useTranslations("home");
  const catalog = useTranslations("catalog");
  const describe = useDrawingSummary();
  const { name } = displayName(entry, useLocale());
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
              {t("hero.title")}
            </h1>
          </div>
          <div className="grid gap-5">
            <p className="text-subheading">{t("hero.text")}</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/catalog" className={buttonClass("primary")}>
                {t("hero.explore")}
              </Link>
              <Link href="/docs" className={buttonClass("secondary")}>
                {t("hero.docs")}
              </Link>
            </div>
          </div>
        </div>
        <Compare
          className="hero-compare"
          start={46}
          intro
          controls={
            <div className="flex items-center gap-2">
              <ColorPresets color={color} onPick={setColor} className="flex-1 sm:w-72" />
              <input
                type="color"
                className={COLOR_INPUT}
                value={color}
                onChange={(event) => setColor(event.target.value)}
                aria-label={t("hero.color")}
              />
            </div>
          }
          label={t("hero.compare", { name })}
          beforeLabel={catalog("wall.drawing")}
          afterLabel={catalog("wall.finished")}
          before={
            <div
              className="hero-art"
              role="img"
              aria-label={catalog("drawing.label", {
                name,
                summary: describe(drawingParts(entryDrawing(entry).shapes)),
              })}
            >
              <div className="line-art" style={lineMask(entry, HERO_HEIGHT)} />
            </div>
          }
          after={
            <div
              className="hero-art"
              role="img"
              aria-label={t("hero.finishedArt", { name, color })}
              style={borderFill(entry, inkOn(color))}
            />
          }
        />
        <div className="container-page pt-4">
          <p className="text-center text-small text-balance">{t("hero.notice", { name })}</p>
        </div>
      </section>

      <section aria-labelledby="use-title" className="container-page py-16 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pb-8 lg:pb-10">
          <div className="grid gap-2">
            <h2 id="use-title" className="text-title">
              {t("use.title")}
            </h2>
            <p className="text-fg-muted">{t("use.text")}</p>
          </div>
          <Link href={playgroundHref(entry.id, color)} className={buttonClass("secondary")}>
            {t("use.customize")}
          </Link>
        </div>
        <InUseGrid entry={entry} color={color} />
      </section>

      <section
        aria-labelledby="collection-title"
        className="collection border-t border-border-subtle"
      >
        <div className="container-page flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-16 pb-8 lg:pt-24 lg:pb-10">
          <div className="grid gap-2">
            <h2 id="collection-title" className="text-title">
              {t("collection.title")}
            </h2>
            <p className="text-fg-muted">{t("collection.text", { count: studyCount })}</p>
          </div>
          <Link href="/docs/studies" className={buttonClass("secondary")}>
            {t("collection.all", { count: studyCount })}
          </Link>
        </div>
        <WallSurface color={color}>{collection}</WallSurface>
      </section>

      <section aria-labelledby="developers-title" className="bg-surface">
        <div className="container-page grid gap-8 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div className="grid content-start justify-items-start gap-5">
            <h2 id="developers-title" className="text-title">
              {t("code.title")}
            </h2>
            <p className="max-w-[48ch] text-subheading text-fg-muted">{t("code.text")}</p>
            <Link href="/docs#install" className={buttonClass("secondary")}>
              {t("code.guide")}
            </Link>
          </div>
          <div className="grid min-w-0 content-start gap-4">
            <CodeBlock
              code={INSTALL_COMMAND}
              title={t("code.terminal")}
              label={t("code.install")}
            />
            <CodeBlock code={code} title="main.js" label={t("code.example")} />
          </div>
        </div>
      </section>
    </>
  );
}
