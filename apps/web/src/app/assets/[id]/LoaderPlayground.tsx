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
import { displayName, hasPackageExport, type LoaderEntry } from "../../../lib/catalog";
import { loaderWidths } from "../../../lib/loader-art";
import { colorFromParams, sizeFromParams } from "../../../lib/playground-link";
import {
  loaderHtmlSnippet,
  loaderJavascriptSnippet,
  serverLoaderSnippet,
} from "../../../lib/snippets";
import { WallSurface } from "../../../components/Wall";
import type { AssetSlots } from "./AssetDetail";
import { ColorField } from "./ColorField";
import { ExportPanel } from "./ExportPanel";
import { ServerCodeNote } from "./ServerCodeNote";
import { Stage } from "./Stage";

interface LoaderPlaygroundProps {
  readonly entry: LoaderEntry;
  readonly slots: AssetSlots;
  readonly initialSize?: number;
  /** Starting color (lowercase `#rrggbb`), e.g. from a shared link. */
  readonly initialColor?: string | null;
}

/** Starts the playground from the color and size in the URL. */
export function LoaderPlaygroundFromParams(props: LoaderPlaygroundProps) {
  const params = useSearchParams();
  return (
    <LoaderPlayground
      {...props}
      initialColor={colorFromParams(params)}
      initialSize={sizeFromParams(params, props.entry)}
    />
  );
}

/** A loader's page, laid out like the icon page, with its speed and progress. */
export function LoaderPlayground({
  entry,
  slots,
  initialSize,
  initialColor,
}: LoaderPlaygroundProps) {
  const { asset } = entry;
  const t = useTranslations("asset");
  const { name } = displayName(entry, useLocale());
  const ids = useId();
  const startColor = initialColor ?? DEFAULT_COLOR;
  const widths = loaderWidths(asset);
  const hasSteps = asset.parts.some(({ step }) => step);

  const [size, setSize] = useState(initialSize ?? asset.size.default);
  const [colorText, setColorText] = useState(startColor);
  const [color, setColor] = useState(startColor);
  const [duration, setDuration] = useState(asset.duration.default);
  // `null` while it moves; a number while it shows progress.
  const [progress, setProgress] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);

  const colorError = isHexColor(colorText) ? null : t("edit.colorError");
  const invalid = colorError !== null;
  const value = progress ?? undefined;
  const isDefault =
    colorText.toLowerCase() === DEFAULT_COLOR &&
    size === asset.size.default &&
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
      id: "js",
      label: "JavaScript",
      fileName: "main.js",
      code: hasPackageExport(entry)
        ? loaderJavascriptSnippet(entry, settings)
        : serverLoaderSnippet(publicAssetUrl(entry.id), settings),
    },
    {
      id: "html",
      label: "HTML",
      fileName: "index.html",
      code: loaderHtmlSnippet(render.fileName, render.width, render.height),
    },
    { id: "svg", label: "SVG", fileName: render.fileName, code: render.svg },
  ];

  function onColorText(text: string) {
    setColorText(text);
    if (isHexColor(text)) setColor(text.toLowerCase());
  }

  function reset() {
    setColorText(DEFAULT_COLOR);
    setColor(DEFAULT_COLOR);
    setSize(asset.size.default);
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
            <div className="grid min-w-0 gap-2">
              <span id={`${ids}-size`} className={FIELD_LABEL}>
                {t("edit.widthTitle")}
              </span>
              <div className="grid grid-cols-4 gap-2" role="group" aria-labelledby={`${ids}-size`}>
                {widths.map((width) => (
                  <button
                    key={width}
                    type="button"
                    className="choice"
                    aria-pressed={width === size}
                    onClick={() => setSize(width)}
                  >
                    {width} px
                  </button>
                ))}
              </div>
              <span className={FIELD_HELP}>{t("edit.widthHelp")}</span>
            </div>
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
          <div className="contents print:hidden">{slots.credits}</div>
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
            {hasPackageExport(entry) ? null : <ServerCodeNote />}
            <p className="text-small text-fg-muted">{t("code.loader")}</p>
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
