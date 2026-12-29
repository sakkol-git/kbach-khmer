"use client";

import { Label } from "../../../components/LanguagePreview";
import { Stage } from "./Stage";
import { ColorField } from "./ColorField";
import type { AssetSlots } from "./AssetDetail";
import { ExportPanel } from "./ExportPanel";
import { useId, useMemo, useState } from "react";
import { isHexColor, renderBorder } from "kbach-khmer";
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
import { hasPackageExport, type BorderEntry } from "../../../lib/catalog";
import {
  cssSnippet,
  javascriptSnippet,
  reactSnippet,
  serverBorderReactSnippet,
  serverBorderSnippet,
  serverBorderVueSnippet,
  saveBorderSnippet,
  vueSnippet,
  type SnippetSettings,
} from "../../../lib/snippets";
import { publicAssetUrl } from "../../../lib/api/public";
import { ServerCodeNote } from "./ServerCodeNote";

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
 * (below it on a phone); code and the record follow.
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
  const settings: SnippetSettings = { color, motifSize };
  const presetWidth = WIDTH_PRESETS.find((p) => p.id === preset)?.width ?? null;

  const tabs: CodeTab[] = [
    { id: "css", label: "CSS", fileName: "border.css", code: cssSnippet(render) },
    // Assets outside the package are loaded from the catalog server instead of imported.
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
      : [
          {
            id: "js",
            label: "JavaScript",
            fileName: "main.js",
            code: serverBorderSnippet(publicAssetUrl(entry.id), settings),
          },
          {
            id: "vue",
            label: "Vue",
            fileName: "PageBorder.vue",
            code: serverBorderVueSnippet(publicAssetUrl(entry.id), settings),
          },
          {
            id: "react",
            label: "React",
            fileName: "PageBorder.jsx",
            code: serverBorderReactSnippet(publicAssetUrl(entry.id), settings),
          },
          {
            id: "node",
            label: "Node.js",
            fileName: "border.mjs",
            code: saveBorderSnippet(publicAssetUrl(entry.id), settings),
          },
        ]),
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
        />

        <div className="asset-panel">
          {slots.title}
          <p className="hidden font-mono text-small print:block">
            {color}, one repeat {motifSize} px wide
          </p>
          <section className="grid gap-6 print:hidden" aria-labelledby={`${ids}-adjust`}>
            <div className="-my-2 flex items-center justify-between">
              <h2 id={`${ids}-adjust`} className="text-body">
                <Label id="Customize" />
              </h2>
              <button
                type="button"
                className={buttonClass("ghost", "standard", "-mr-2 px-2!")}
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
                aria-label="Motif size slider"
                aria-valuetext={`${motifSize} pixels`}
              />
              <span id={`${ids}-size-msg`} className={sizeError ? STATUS_ERROR : FIELD_HELP}>
                {sizeError ??
                  `Width of one repeat unit, ${asset.motifSize.min}–${asset.motifSize.max}px.`}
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
          <div className="contents print:hidden">{slots.credits}</div>
        </div>
      </div>

      <div>
        <div className="container-page grid gap-x-16 gap-y-12 py-12 lg:grid-cols-2 lg:py-16">
          <section
            className="grid min-w-0 content-start gap-4 print:hidden"
            aria-labelledby={`${ids}-code`}
          >
            <h2 id={`${ids}-code`}>
              <Label id="Code" />
            </h2>
            <p className="text-small text-fg-muted">
              Uses the settings above, so the copied code draws the border shown at actual size.
            </p>
            {hasPackageExport(entry) ? null : (
              <ServerCodeNote>
                The Node.js script saves it as CSS instead, so your site keeps working if the server
                is down.
              </ServerCodeNote>
            )}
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
