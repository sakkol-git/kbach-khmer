"use client";

import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { isHexColor, renderLoader } from "kbach-khmer";
import { CodeTabs, type CodeTab } from "../../../components/CodeTabs";
import { LoaderArt } from "../../../components/LoaderArt";
import { FIELD_HELP, FIELD_LABEL, STATUS_ERROR, buttonClass, cx } from "../../../components/ui";
import { publicAssetUrl } from "../../../lib/api/public";
import { DEFAULT_COLOR } from "../../../lib/artwork";
import { setCatalogColor } from "../../../lib/catalog-color";
import { displayName, hasPackageExport, type LoaderEntry } from "../../../lib/catalog";
import { loaderWidths } from "../../../lib/loader-art";
import { colorFromParams, durationFromParams, sizeFromParams } from "../../../lib/playground-link";
import {
  loaderHtmlSnippet,
  loaderJavascriptSnippet,
  serverLoaderSnippet,
  textColorSvg,
} from "../../../lib/snippets";
import { WallSurface } from "../../../components/Wall";
import type { AssetSlots } from "./AssetDetail";
import { ColorField } from "./ColorField";
import { ExportPanel } from "./ExportPanel";
import { NextVersionNote } from "./ServerCodeNote";
import { SizeField, useSize } from "./SizeField";
import { Stage } from "./Stage";

interface LoaderPlaygroundProps {
  readonly entry: LoaderEntry;
  readonly slots: AssetSlots;
  readonly initialSize?: number;
  /** Starting color (lowercase `#rrggbb`), e.g. from a shared link. */
  readonly initialColor?: string | null;
  readonly initialDuration?: number;
}

/** Starts the playground from the color, size and cycle in the URL. */
export function LoaderPlaygroundFromParams(props: LoaderPlaygroundProps) {
  const params = useSearchParams();
  return (
    <LoaderPlayground
      {...props}
      initialColor={colorFromParams(params)}
      initialSize={sizeFromParams(params, props.entry)}
      initialDuration={durationFromParams(params, props.entry.asset.duration)}
    />
  );
}

/** A loader's page, laid out like the icon page, with its speed and progress. */
export function LoaderPlayground({
  entry,
  slots,
  initialSize,
  initialColor,
  initialDuration,
}: LoaderPlaygroundProps) {
  const { asset } = entry;
  const t = useTranslations("asset");
  const { name } = displayName(entry, useLocale());
  const ids = useId();
  const startColor = initialColor ?? DEFAULT_COLOR;
  const hasSteps = asset.parts.some(({ step }) => step);

  const width = useSize(asset.size, initialSize);
  const { size } = width;
  const [colorText, setColorText] = useState(startColor);
  const [color, setColor] = useState(startColor);
  const [duration, setDuration] = useState(initialDuration ?? asset.duration.default);
  // `null` while it moves; a number while it shows progress.
  const [progress, setProgress] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  const colorError = isHexColor(colorText) ? null : t("edit.colorError");
  const invalid = colorError !== null || !width.valid;
  const value = progress ?? undefined;
  const isDefault =
    colorText.toLowerCase() === DEFAULT_COLOR &&
    width.isDefault &&
    duration === asset.duration.default &&
    progress === null;
  const settings = { size, color, duration, value };
  const render = renderLoader(asset, {
    size,
    color,
    duration,
    ...(progress === null ? {} : { value: progress }),
  });
  const seconds = t("edit.seconds", { seconds: duration / 1000 });

  const tabs: CodeTab[] = [
    {
      id: "html",
      label: "HTML",
      fileName: "index.html",
      code: loaderHtmlSnippet(render.fileName, render.width, render.height),
    },
    {
      id: "js",
      label: "JavaScript",
      fileName: "main.js",
      code: hasPackageExport(entry)
        ? loaderJavascriptSnippet(entry, settings)
        : serverLoaderSnippet(publicAssetUrl(entry.id), settings),
    },
    { id: "svg", label: "SVG", fileName: render.fileName, code: render.svg },
    {
      id: "text-color",
      label: t("code.textColor"),
      fileName: `${entry.id}.svg`,
      code: textColorSvg(render),
    },
  ];

  function onColorText(text: string) {
    setColorText(text);
    if (!isHexColor(text)) return;
    setColor(text.toLowerCase());
    // The catalog follows, so the next piece opens in this color too.
    setCatalogColor(text);
  }

  function reset() {
    onColorText(DEFAULT_COLOR);
    width.reset();
    setDuration(asset.duration.default);
    setProgress(null);
  }

  return (
    <div className="asset">
      <div className="asset-top">
        <Stage
          entry={entry}
          breadcrumb={slots.breadcrumb}
          color={color}
          size={size}
          duration={duration === asset.duration.default ? undefined : duration}
          invalid={invalid}
          paused={paused}
          finished={(ink) => (
            <LoaderArt
              asset={asset}
              color={ink}
              duration={duration}
              value={value}
              label={t("stage.art", { name, color })}
              className="art-loader"
            />
          )}
          tools={
            <button
              type="button"
              className={buttonClass("ghost", "standard", "px-2!")}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {t("stage.pause")}
            </button>
          }
          actual={
            <div className="grid gap-2 print:hidden">
              <span className="text-small text-fg-muted">
                {t("actual.loader", { width: render.width, height: Math.round(render.height) })}
              </span>
              <div className="overflow-x-auto py-2">
                <div style={{ width: render.width, height: render.height }}>
                  <LoaderArt
                    asset={asset}
                    color={color}
                    duration={duration}
                    value={value}
                    label={t("actual.iconArt", { name })}
                    className="size-full"
                  />
                </div>
              </div>
            </div>
          }
        />

        <div className="asset-panel">
          {slots.title}
          <p className="hidden font-mono text-small print:block">
            {color}, {size} px, {seconds}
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
            <SizeField
              label={t("edit.loaderWidth")}
              help={t("edit.loaderWidthHelp", asset.size)}
              presets={loaderWidths(asset)}
              bounds={asset.size}
              value={width}
            />
            <div className="grid min-w-0">
              <div className="flex items-center justify-between gap-3 text-small">
                <label className={FIELD_LABEL} htmlFor={`${ids}-duration`}>
                  {t("edit.duration")}
                </label>
                <output htmlFor={`${ids}-duration`} className="tabular-nums">
                  {seconds}
                </output>
              </div>
              <input
                id={`${ids}-duration`}
                type="range"
                className="h-control w-full accent-action"
                min={asset.duration.min}
                max={asset.duration.max}
                step={50}
                value={duration}
                disabled={progress !== null}
                aria-valuetext={seconds}
                onChange={(event) => setDuration(Number(event.target.value))}
              />
              <span className={FIELD_HELP}>{t("edit.durationHelp")}</span>
            </div>
            {hasSteps ? (
              <div className="grid min-w-0">
                <label className="flex min-h-control items-center gap-2 text-small font-medium">
                  <input
                    type="checkbox"
                    checked={progress !== null}
                    onChange={(event) => setProgress(event.target.checked ? 40 : null)}
                  />
                  {t("edit.progress")}
                </label>
                <div className={cx("flex items-center gap-4", progress === null && "hidden")}>
                  <input
                    type="range"
                    className="h-control min-w-0 flex-1 accent-action"
                    min={0}
                    max={100}
                    value={progress ?? 0}
                    aria-label={t("edit.progressValue")}
                    onChange={(event) => setProgress(Number(event.target.value))}
                  />
                  <span className="w-12 text-right text-small tabular-nums">{progress}%</span>
                </div>
                <span className={FIELD_HELP}>{t("edit.progressHelp")}</span>
              </div>
            ) : null}
          </section>
          <div className="contents print:hidden">
            <ExportPanel
              invalid={invalid}
              entry={entry}
              color={color}
              size={size}
              loader={{ duration, value }}
              copyText={render.svg}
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
            <p className="text-small text-fg-muted">{t("code.loader")}</p>
            <NextVersionNote kind="loader" />
            {invalid ? (
              <p role="status" className={STATUS_ERROR}>
                {t("code.fix")}
              </p>
            ) : (
              <CodeTabs tabs={tabs} label={t("code.tabs")} wrap />
            )}
          </section>
          {slots.record}
        </div>
      </div>
      <WallSurface color={color}>{slots.more}</WallSurface>
    </div>
  );
}
