"use client";

import { useLocale, useTranslations } from "next-intl";
import { Stage } from "./Stage";
import { ColorField } from "./ColorField";
import { WallSurface } from "../../../components/Wall";
import type { AssetSlots } from "./AssetDetail";
import { ExportPanel } from "./ExportPanel";
import { useId, useMemo, useState } from "react";
import { isHexColor, renderBorder, renderPattern } from "kbach-khmer";
import { repeatedStyle } from "../../../components/BorderStrip";
import { CodeTabs, type CodeTab } from "../../../components/CodeTabs";
import {
  FIELD_HELP,
  FIELD_LABEL,
  INPUT_MONO,
  SELECT_QUIET,
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import { DEFAULT_COLOR, inkFill } from "../../../lib/artwork";
import { setCatalogColor } from "../../../lib/catalog-color";
import {
  displayName,
  hasPackageExport,
  type BorderEntry,
  type PatternEntry,
} from "../../../lib/catalog";
import {
  cssSnippet,
  javascriptSnippet,
  reactSnippet,
  saveRepeatSnippet,
  serverRepeatReactSnippet,
  serverRepeatSnippet,
  serverRepeatVueSnippet,
  vueSnippet,
  type SnippetSettings,
  textColorBorderCss,
} from "../../../lib/snippets";
import { publicAssetUrl } from "../../../lib/api/public";
import { NextVersionNote, PackageCodeNote, ServerCodeNote } from "./ServerCodeNote";

const WIDTH_PRESETS = [
  { id: "full", label: null, width: null },
  { id: "360", label: "360 px", width: 360 },
  { id: "768", label: "768 px", width: 768 },
  { id: "1280", label: "1280 px", width: 1280 },
] as const;

type WidthPreset = (typeof WIDTH_PRESETS)[number]["id"];

/** The message for a motif size that cannot be used, or `null`. */
function motifError(text: string, min: number, max: number) {
  if (text.trim() === "") return "motifEmpty";
  const value = Number(text);
  if (!Number.isFinite(value)) return "motifNumber";
  return value < min || value > max ? "motifRange" : null;
}

interface PlaygroundProps {
  readonly entry: BorderEntry | PatternEntry;
  readonly slots: AssetSlots;
  readonly initialSize?: number;
  /** Starting color (lowercase `#rrggbb`), e.g. from a homepage link. */
  readonly initialColor?: string | null;
}

/** A pattern at actual size fills an area this many pixels high. */
const ACTUAL_HEIGHT = 160;

/**
 * Page of a border or a pattern. The artwork fills the first screen with the controls beside it
 * (below it on a phone); code and the record follow.
 */
export function Playground({ entry, slots, initialSize, initialColor }: PlaygroundProps) {
  const { asset, kind } = entry;
  const t = useTranslations("asset");
  const { name } = displayName(entry, useLocale());
  const { min, max } = asset.motifSize;
  const ids = useId();
  const startColor =
    initialColor && isHexColor(initialColor) ? initialColor.toLowerCase() : DEFAULT_COLOR;

  // Field text is kept separately from the last valid value, so the preview
  // stays on screen while someone is part-way through typing.
  const [colorText, setColorText] = useState(startColor);
  const [color, setColor] = useState(startColor);
  const [motifText, setMotifText] = useState(String(initialSize ?? asset.motifSize.default));
  const [motifSize, setMotifSize] = useState(initialSize ?? asset.motifSize.default);
  const [preset, setPreset] = useState<WidthPreset>("full");

  const colorError = isHexColor(colorText) ? null : t("edit.colorError");
  const sizeProblem = motifError(motifText, min, max);
  const sizeError = sizeProblem && t(`edit.${sizeProblem}`, { min, max });
  const invalid = colorError !== null || sizeError !== null;
  const isDefault =
    colorText.toLowerCase() === DEFAULT_COLOR && motifText === String(asset.motifSize.default);

  const render = useMemo(
    () =>
      asset.kind === "horizontal-border"
        ? renderBorder(asset, { color, motifSize })
        : renderPattern(asset, { color, motifSize }),
    [asset, color, motifSize],
  );
  const settings: SnippetSettings = { color, motifSize };
  const component = kind === "border" ? "PageBorder" : "PagePattern";
  const presetWidth = WIDTH_PRESETS.find((p) => p.id === preset)?.width ?? null;

  const imported = { ...entry, ...slots.packageExport };
  const tabs: CodeTab[] = [
    { id: "css", label: "CSS", fileName: `${kind}.css`, code: cssSnippet(render) },
    // Assets outside the package are loaded from the catalog server instead of imported.
    ...(hasPackageExport(imported)
      ? [
          {
            id: "js",
            label: "JavaScript",
            fileName: "main.js",
            code: javascriptSnippet(imported, settings),
          },
          {
            id: "vue",
            label: "Vue",
            fileName: `${component}.vue`,
            code: vueSnippet(imported, settings),
          },
          {
            id: "react",
            label: "React",
            fileName: `${component}.jsx`,
            code: reactSnippet(imported, settings),
          },
        ]
      : [
          {
            id: "js",
            label: "JavaScript",
            fileName: "main.js",
            code: serverRepeatSnippet(kind, publicAssetUrl(entry.id), settings),
          },
          {
            id: "vue",
            label: "Vue",
            fileName: `${component}.vue`,
            code: serverRepeatVueSnippet(kind, publicAssetUrl(entry.id), settings),
          },
          {
            id: "react",
            label: "React",
            fileName: `${component}.jsx`,
            code: serverRepeatReactSnippet(kind, publicAssetUrl(entry.id), settings),
          },
          {
            id: "node",
            label: "Node.js",
            fileName: `${kind}.mjs`,
            code: saveRepeatSnippet(kind, publicAssetUrl(entry.id), settings),
          },
        ]),
    ...("height" in render
      ? [
          {
            id: "text-color",
            label: t("code.textColorCss"),
            fileName: "border.css",
            code: textColorBorderCss(render),
          },
        ]
      : []),
  ];

  function onColorText(value: string) {
    setColorText(value);
    if (!isHexColor(value)) return;
    setColor(value.toLowerCase());
    // The catalog follows, so the next piece opens in this color too.
    setCatalogColor(value);
  }

  function onMotifText(value: string) {
    setMotifText(value);
    if (motifError(value, min, max) === null) {
      setMotifSize(Number(value));
    }
  }

  function reset() {
    onColorText(DEFAULT_COLOR);
    setMotifText(String(asset.motifSize.default));
    setMotifSize(asset.motifSize.default);
  }

  return (
    <div className="asset">
      <div className="asset-top">
        <Stage
          entry={entry}
          breadcrumb={slots.breadcrumb}
          color={color}
          size={motifSize}
          invalid={invalid}
          actual={
            <>
              <div className="flex min-h-control items-center justify-between gap-3 text-small text-fg-muted">
                <span>
                  {t("actual.tile", {
                    width: Math.round(render.tileWidth),
                    height: Math.round(render.tileHeight),
                  })}
                </span>
                <select
                  className={cx(SELECT_QUIET, "-mr-2")}
                  value={preset}
                  onChange={(event) => setPreset(event.target.value as WidthPreset)}
                  aria-label={t("actual.width")}
                >
                  {WIDTH_PRESETS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label ?? t("actual.fit")}
                    </option>
                  ))}
                </select>
              </div>
              <div
                tabIndex={0}
                role="region"
                aria-label={t(`actual.${kind}`)}
                className="overflow-x-auto py-3"
              >
                <div
                  style={{
                    ...(kind === "pattern" ? { height: ACTUAL_HEIGHT } : {}),
                    ...inkFill(repeatedStyle(render)),
                    width: presetWidth ?? "100%",
                  }}
                  role="img"
                  aria-label={
                    presetWidth
                      ? t("actual.borderArtWidth", { name, width: presetWidth })
                      : t("actual.borderArt", { name })
                  }
                />
              </div>
            </>
          }
        />

        <div className="asset-panel">
          {slots.title}
          <p className="hidden font-mono text-small print:block">
            {t(`print.${kind}`, { color, size: motifSize })}
          </p>
          <section className="grid gap-6 print:hidden" aria-labelledby={`${ids}-adjust`}>
            <div className="-my-2 flex items-center justify-between">
              <h2 id={`${ids}-adjust`} className="text-body">
                {t("edit.title")}
              </h2>
              <button
                type="button"
                className={buttonClass("ghost", "standard", "-mr-2 px-2!")}
                onClick={reset}
                disabled={isDefault}
              >
                {t("edit.reset")}
              </button>
            </div>
            <ColorField
              color={color}
              text={colorText}
              error={colorError}
              original={asset.color.default}
              onText={onColorText}
            />
            <div className="grid min-w-0 gap-2">
              <div className="flex items-center justify-between gap-3">
                <label className={FIELD_LABEL} htmlFor={`${ids}-size`}>
                  {t("edit.motif")}
                </label>
                <input
                  id={`${ids}-size`}
                  className={cx(INPUT_MONO, "w-24! flex-none")}
                  type="number"
                  inputMode="decimal"
                  min={asset.motifSize.min}
                  max={asset.motifSize.max}
                  step={0.1}
                  value={motifText}
                  onChange={(event) => onMotifText(event.target.value)}
                  aria-invalid={sizeError ? true : undefined}
                  aria-describedby={`${ids}-size-msg`}
                />
              </div>
              <input
                type="range"
                className="h-control w-full accent-action"
                min={asset.motifSize.min}
                max={asset.motifSize.max}
                step={0.1}
                value={motifSize}
                onChange={(event) => onMotifText(event.target.value)}
                aria-label={t("edit.motifSlider")}
                aria-valuetext={t("edit.motifValue", { size: motifSize })}
              />
              <span id={`${ids}-size-msg`} className={sizeError ? STATUS_ERROR : FIELD_HELP}>
                {sizeError ?? t("edit.motifHelp", { min, max })}
              </span>
            </div>
          </section>
          <div className="contents print:hidden">
            <ExportPanel
              invalid={invalid}
              entry={entry}
              color={color}
              size={motifSize}
              tileHeight={render.tileHeight}
              copyText={cssSnippet(render)}
            />
          </div>
        </div>
      </div>

      <div>
        <div className="grid container-page gap-x-16 gap-y-12 py-12 lg:grid-cols-2 lg:py-16">
          <section
            className="grid min-w-0 content-start gap-4 print:hidden"
            id="code"
            aria-labelledby={`${ids}-code`}
          >
            <h2 id={`${ids}-code`}>{t("code.title")}</h2>
            <p className="text-small text-fg-muted">{t(`code.${kind}`)}</p>
            {hasPackageExport(imported) ? (
              <PackageCodeNote />
            ) : (
              <ServerCodeNote>{t("code.serverNode")}</ServerCodeNote>
            )}
            {kind === "pattern" ? <NextVersionNote kind="pattern" /> : null}
            {invalid ? (
              <p role="status" className={STATUS_ERROR}>
                {t("code.fix")}
              </p>
            ) : (
              <CodeTabs tabs={tabs} label={t("code.tabs")} />
            )}
          </section>
          {slots.record}
        </div>
      </div>
      <WallSurface color={color}>{slots.more}</WallSurface>
    </div>
  );
}
