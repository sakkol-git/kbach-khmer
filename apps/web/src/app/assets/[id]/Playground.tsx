"use client";

import { Label } from "../../../components/LanguagePreview";
import { Preview } from "./Preview";
import { ExportPanel } from "./ExportPanel";
import { useId, useMemo, useState } from "react";
import { isHexColor, renderBorder, type BorderRender } from "kbach-khmer";
import { borderStyle } from "../../../components/BorderStrip";
import { CodeTabs, type CodeTab } from "../../../components/CodeTabs";
import {
  CANVAS,
  CARD,
  COLOR_INPUT,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT_MONO,
  SELECT,
  SEGMENT_ITEM,
  SEGMENT_TRACK,
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import { hasPackageExport, type BorderEntry } from "../../../lib/catalog";
import {
  cssSnippet,
  javascriptSnippet,
  reactSnippet,
  vueSnippet,
  type SnippetSettings,
} from "../../../lib/snippets";

const WIDTH_PRESETS = [
  { id: "full", label: "Fit width", width: null },
  { id: "360", label: "360 px", width: 360 },
  { id: "768", label: "768 px", width: 768 },
  { id: "1280", label: "1280 px", width: 1280 },
] as const;

type WidthPreset = (typeof WIDTH_PRESETS)[number]["id"];
type PreviewView = "context" | "tile";

function motifError(text: string, min: number, max: number): string | null {
  if (text.trim() === "") return "Enter a motif size.";
  const value = Number(text);
  if (!Number.isFinite(value)) return "Motif size must be a number.";
  if (value < min || value > max) return `Motif size must be between ${min} and ${max}px.`;
  return null;
}

/** Tile magnification so one tile fills the detail view without overflowing it. */
function zoomFor(render: BorderRender): number {
  const zoom = Math.min(160 / render.tileHeight, 320 / render.tileWidth, 8);
  return Math.max(1, Math.floor(zoom * 2) / 2);
}

function formatPx(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

interface PlaygroundProps {
  readonly entry: BorderEntry;
  /** Starting color (lowercase `#rrggbb`), e.g. from a homepage link. Defaults to the asset's. */
  readonly initialSize?: number;
  readonly initialColor?: string | null;
}

/**
 * Customization workspace. The order follows what a visitor does: see the
 * border in place, adjust it, download it. On wide screens the controls sit
 * beside the preview; code follows below the preview.
 */
export function Playground({ entry, initialSize, initialColor }: PlaygroundProps) {
  const { asset } = entry;
  const ids = useId();
  const startColor =
    initialColor && isHexColor(initialColor)
      ? initialColor.toLowerCase()
      : asset.color.default.toLowerCase();

  // Field text is kept separately from the last valid value, so the preview
  // stays on screen while someone is part-way through typing.
  const [colorText, setColorText] = useState(startColor);
  const [color, setColor] = useState(startColor);
  const [motifText, setMotifText] = useState(String(initialSize ?? asset.motifSize.default));
  const [motifSize, setMotifSize] = useState(initialSize ?? asset.motifSize.default);
  const [view, setView] = useState<PreviewView>("context");
  const [preset, setPreset] = useState<WidthPreset>("full");

  const colorError = isHexColor(colorText)
    ? null
    : "Use a hex color in #RRGGBB format, e.g. #8B5E34.";
  const sizeError = motifError(motifText, asset.motifSize.min, asset.motifSize.max);
  const invalid = colorError !== null || sizeError !== null;
  const isDefault =
    colorText.toLowerCase() === asset.color.default.toLowerCase() &&
    motifText === String(asset.motifSize.default);

  const render = useMemo(
    () => renderBorder(asset, { color, motifSize }),
    [asset, color, motifSize],
  );
  const zoom = zoomFor(render);
  const settings: SnippetSettings = { color, motifSize };
  const presetWidth = WIDTH_PRESETS.find((p) => p.id === preset)?.width ?? null;

  const tabs: CodeTab[] = [
    { id: "css", label: "CSS", fileName: "border.css", code: cssSnippet(render) },
    // A package import example only exists for assets the package exports.
    ...(hasPackageExport(entry)
      ? [
          {
            id: "js",
            label: "JavaScript",
            fileName: "main.js",
            code: javascriptSnippet(entry, settings),
          },
          {
            id: "vue",
            label: "Vue",
            fileName: "PageBorder.vue",
            code: vueSnippet(entry, settings),
          },
          {
            id: "react",
            label: "React",
            fileName: "PageBorder.jsx",
            code: reactSnippet(entry, settings),
          },
        ]
      : []),
  ];

  function onColorText(value: string) {
    setColorText(value);
    if (isHexColor(value)) setColor(value.toLowerCase());
  }

  function onMotifText(value: string) {
    setMotifText(value);
    if (motifError(value, asset.motifSize.min, asset.motifSize.max) === null) {
      setMotifSize(Number(value));
    }
  }

  function reset() {
    setColorText(asset.color.default.toLowerCase());
    setColor(asset.color.default.toLowerCase());
    setMotifText(String(asset.motifSize.default));
    setMotifSize(asset.motifSize.default);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
      {/* 1. The border itself, in context, at actual size. */}
      <figure className="m-0 grid min-w-0 gap-2 lg:col-start-1 lg:row-start-1">
        <Preview color={color} size={motifSize} invalid={invalid}>
          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className={SEGMENT_TRACK} role="group" aria-label="Preview">
              <button
                type="button"
                className={SEGMENT_ITEM}
                aria-pressed={view === "context"}
                onClick={() => setView("context")}
              >
                <Label id="In context" />
              </button>
              <button
                type="button"
                className={SEGMENT_ITEM}
                aria-pressed={view === "tile"}
                onClick={() => setView("tile")}
              >
                <Label id="Tile detail" />
              </button>
            </div>
            {view === "context" ? (
              <select
                className={cx(SELECT, "min-h-9! w-auto! text-sm!")}
                value={preset}
                onChange={(event) => setPreset(event.target.value as WidthPreset)}
                aria-label="Preview width"
              >
                {WIDTH_PRESETS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          {view === "context" ? (
            <div
              tabIndex={0}
              role="region"
              aria-label="Border preview"
              className={cx(CANVAS, "overflow-x-auto p-3 sm:p-6")}
            >
              <div
                className="preview-surface mx-auto overflow-hidden rounded-md border border-border bg-surface-raised shadow-sm transition-[width] duration-(--duration-base) ease-out"
                style={presetWidth ? { width: `${presetWidth}px` } : undefined}
              >
                <div
                  className="block w-full"
                  style={borderStyle(render)}
                  role="img"
                  aria-label={`${entry.nameEn} repeated at actual size across ${presetWidth ? `${presetWidth} pixels` : "the preview width"}`}
                />
                <div className="grid justify-items-center gap-2 px-3 py-4 text-center sm:py-9">
                  <span className="text-xs font-semibold tracking-[.18em] uppercase">
                    YAD · Page prototype
                  </span>
                  <span className="display-type text-2xl sm:text-4xl">Community events</span>
                </div>
                <div className="block w-full" style={borderStyle(render)} aria-hidden="true" />
              </div>
            </div>
          ) : (
            <div
              className={cx(
                CANVAS,
                "preview-surface grid min-h-40 grid-cols-[minmax(0,1fr)] place-items-center canvas-grid px-4 py-8",
              )}
            >
              <div
                className="justify-self-center bg-size-[100%_100%] bg-no-repeat outline-1 outline-border-control outline-dashed"
                role="img"
                aria-label={`One repeat tile of ${entry.nameEn}, magnified ${zoom} times`}
                style={{
                  width: `min(100%, ${render.tileWidth * zoom}px)`,
                  aspectRatio: `${render.tileWidth} / ${render.tileHeight}`,
                  backgroundImage: render.backgroundImage,
                }}
              />
            </div>
          )}
        </Preview>
        <figcaption className="text-xs text-fg-muted">
          <span className="font-mono">
            {formatPx(render.tileWidth)} × {formatPx(render.tileHeight)} px tile · {render.color}
            {view === "tile" ? ` · shown ${zoom}×` : " · actual size"}
          </span>
        </figcaption>
      </figure>

      {/* 2 and 3. Adjust, then download. Beside the preview on wide screens. */}
      <div className="grid min-w-0 gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby={`${ids}-adjust`}>
          <h2 id={`${ids}-adjust`} className="sr-only">
            Adjust
          </h2>
          <div className={FIELD}>
            <div className="flex min-h-8 items-center justify-between gap-3">
              <label className={FIELD_LABEL} htmlFor={`${ids}-color`}>
                <Label id="Color" />
              </label>
              <button
                type="button"
                className={buttonClass("ghost", "sm")}
                onClick={reset}
                disabled={isDefault}
              >
                <Label id="Reset" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="color"
                className={COLOR_INPUT}
                value={color}
                onChange={(event) => onColorText(event.target.value)}
                aria-label="Color picker"
              />
              <input
                id={`${ids}-color`}
                className={INPUT_MONO}
                value={colorText}
                onChange={(event) => onColorText(event.target.value.trim())}
                aria-invalid={colorError ? true : undefined}
                aria-describedby={`${ids}-color-msg`}
                spellCheck={false}
                autoComplete="off"
                maxLength={7}
              />
            </div>
            <span id={`${ids}-color-msg`} className={colorError ? STATUS_ERROR : FIELD_HELP}>
              {colorError ?? `Default ${asset.color.default.toLowerCase()}.`}
            </span>
          </div>

          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-size`}>
              <Label id="Motif size (px)" />
            </label>
            <div className="flex items-center gap-2">
              <input
                type="range"
                className="w-full accent-accent"
                min={asset.motifSize.min}
                max={asset.motifSize.max}
                step={0.1}
                value={motifSize}
                onChange={(event) => onMotifText(event.target.value)}
                aria-label="Motif size slider"
                aria-valuetext={`${motifSize} pixels`}
              />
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
            <span id={`${ids}-size-msg`} className={sizeError ? STATUS_ERROR : FIELD_HELP}>
              {sizeError ??
                `Width of one repeat unit, ${asset.motifSize.min}–${asset.motifSize.max}px.`}
            </span>
          </div>
        </section>

        <ExportPanel
          invalid={invalid}
          entry={entry}
          color={color}
          size={motifSize}
          tileHeight={render.tileHeight}
          copyText={cssSnippet(render)}
        />
      </div>

      {/* Code for the same settings. Below the preview on wide screens. */}
      <section
        className="grid min-w-0 gap-3 pt-4 lg:col-start-1 lg:row-start-2 lg:pt-2"
        aria-labelledby={`${ids}-code`}
      >
        <div className="grid gap-1">
          <h2 id={`${ids}-code`} className="text-lg">
            <Label id="Code" />
          </h2>
          {hasPackageExport(entry) ? null : (
            <p className="text-sm text-fg-muted">
              This border has no package export, so there is no import example. Use the CSS or the
              downloads.
            </p>
          )}
          <p className="text-sm text-fg-muted">
            Uses the settings above, so the copied code draws the border shown in the preview.
          </p>
        </div>
        {invalid ? (
          <p role="status" className={STATUS_ERROR}>
            Correct the settings above to copy code.
          </p>
        ) : (
          <CodeTabs tabs={tabs} label="Code for these settings" />
        )}
      </section>
    </div>
  );
}
