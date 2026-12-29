"use client";

import { Label } from "../../../components/LanguagePreview";
import { Stage } from "./Stage";
import { ColorField } from "./ColorField";
import { BorderInUse } from "./InUse";
import type { AssetSlots } from "./AssetDetail";
import { ExportPanel } from "./ExportPanel";
import { useId, useMemo, useState } from "react";
import { isHexColor, renderBorder, type BorderRender } from "kbach-khmer";
import { borderStyle } from "../../../components/BorderStrip";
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
import { borderFill } from "../../../lib/artwork";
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
  readonly slots: AssetSlots;
  /** Starting color (lowercase `#rrggbb`), e.g. from a homepage link. Defaults to the asset's. */
  readonly initialSize?: number;
  readonly initialColor?: string | null;
}

/**
 * Border page. The artwork fills the first screen with the controls beside it
 * (below it on a phone); layout examples, code and the record follow.
 */
export function Playground({ entry, slots, initialSize, initialColor }: PlaygroundProps) {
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
  const [tileView, setTileView] = useState(false);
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
    <div className="gallery">
      <div className="asset-top">
        <Stage
          breadcrumb={slots.breadcrumb}
          color={color}
          size={motifSize}
          invalid={invalid}
          tools={
            <button
              type="button"
              className={buttonClass("ghost", "lg", "px-2! font-medium! aria-pressed:bg-fill")}
              aria-pressed={tileView}
              onClick={() => setTileView(!tileView)}
            >
              <Label id="Tile detail" />
            </button>
          }
          actual={
            <>
              <div className="flex min-h-11 items-center justify-between gap-3 text-sm text-fg-muted">
                <span>
                  Actual size, {formatPx(render.tileWidth)} × {formatPx(render.tileHeight)} px tile
                </span>
                <select
                  className={cx(SELECT_QUIET, "-mr-2")}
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
              </div>
              <div
                tabIndex={0}
                role="region"
                aria-label="Border at actual size"
                className="overflow-x-auto py-3"
              >
                <div
                  style={{ ...borderStyle(render), width: presetWidth ?? "100%" }}
                  role="img"
                  aria-label={`${entry.nameEn} repeated at actual size across ${presetWidth ? `${presetWidth} pixels` : "the preview width"}`}
                />
              </div>
            </>
          }
        >
          {tileView ? (
            <div className="grid justify-items-center gap-3 px-4">
              <div
                className="bg-size-[100%_100%] bg-no-repeat outline-1 outline-border-control outline-dashed"
                role="img"
                aria-label={`One repeat tile of ${entry.nameEn}, magnified ${zoom} times`}
                style={{
                  width: `min(100%, ${render.tileWidth * zoom}px)`,
                  aspectRatio: `${render.tileWidth} / ${render.tileHeight}`,
                  backgroundImage: render.backgroundImage,
                }}
              />
              <span className="text-sm text-fg-muted">One repeat tile, shown {zoom}×</span>
            </div>
          ) : (
            <div
              className="art-border"
              role="img"
              aria-label={`${entry.nameEn} in ${color}, enlarged`}
              style={borderFill(entry, color)}
            />
          )}
        </Stage>

        <div className="asset-panel">
          {slots.title}
          <section className="grid gap-6" aria-labelledby={`${ids}-adjust`}>
            <div className="-my-2 flex items-center justify-between">
              <h2 id={`${ids}-adjust`} className="text-base tracking-normal">
                <Label id="Customize" />
              </h2>
              <button
                type="button"
                className={buttonClass("ghost", "lg", "-mr-2 px-2! font-medium!")}
                onClick={reset}
                disabled={isDefault}
              >
                <Label id="Reset" />
              </button>
            </div>
            <ColorField
              color={color}
              text={colorText}
              error={colorError}
              help={`Default ${asset.color.default.toLowerCase()}.`}
              onText={onColorText}
            />
            <div className="grid min-w-0 gap-2">
              <div className="flex items-center justify-between gap-3">
                <label className={FIELD_LABEL} htmlFor={`${ids}-size`}>
                  <Label id="Motif size (px)" />
                </label>
                <input
                  id={`${ids}-size`}
                  className={cx(INPUT_MONO, "min-h-11! w-24! flex-none")}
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
                className="h-8 w-full accent-fg"
                min={asset.motifSize.min}
                max={asset.motifSize.max}
                step={0.1}
                value={motifSize}
                onChange={(event) => onMotifText(event.target.value)}
                aria-label="Motif size slider"
                aria-valuetext={`${motifSize} pixels`}
              />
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
      </div>

      <BorderInUse entry={entry} color={color} />

      <div className="border-t border-border-subtle">
        <div className="container-page grid gap-x-16 gap-y-14 py-12 lg:grid-cols-2 lg:py-18">
          <section className="grid min-w-0 content-start gap-4" aria-labelledby={`${ids}-code`}>
            <h2 id={`${ids}-code`}>
              <Label id="Code" />
            </h2>
            <p className="text-sm text-fg-muted">
              {hasPackageExport(entry)
                ? "Uses the settings above, so the copied code draws the border shown at actual size."
                : "This revision is not in the package, so there is no import example. Use the CSS or the downloads."}
            </p>
            {invalid ? (
              <p role="status" className={STATUS_ERROR}>
                Correct the settings above to copy code.
              </p>
            ) : (
              <CodeTabs tabs={tabs} label="Code for these settings" />
            )}
          </section>
          {slots.record}
        </div>
      </div>
    </div>
  );
}
