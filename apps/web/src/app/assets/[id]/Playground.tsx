"use client";

import { useId, useMemo, useState } from "react";
import { exportBorderSvg, isHexColor, renderBorder, type BorderRender } from "kbach-khmer";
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
  SEGMENT_ITEM,
  SEGMENT_TRACK,
  STATUS,
  STATUS_ERROR,
  STATUS_SUCCESS,
  buttonClass,
  cx,
} from "../../../components/ui";
import type { CatalogEntry } from "../../../lib/catalog";
import { describeError } from "../../../lib/errors";
import { PNG_LIMITS, checkPngSize, saveBlob, svgToPng } from "../../../lib/export";
import {
  cssSnippet,
  javascriptSnippet,
  reactSnippet,
  vueSnippet,
  type SnippetSettings,
} from "../../../lib/snippets";

const WIDTH_PRESETS = [
  { id: "360", label: "360", width: 360 },
  { id: "768", label: "768", width: 768 },
  { id: "1280", label: "1280", width: 1280 },
  { id: "full", label: "Full", width: null },
] as const;

type WidthPreset = (typeof WIDTH_PRESETS)[number]["id"];

function motifError(text: string, min: number, max: number): string | null {
  if (text.trim() === "") return "Enter a motif size.";
  const value = Number(text);
  if (!Number.isFinite(value)) return "Motif size must be a number.";
  if (value < min || value > max) return `Motif size must be between ${min} and ${max}px.`;
  return null;
}

/** Tile magnification so one tile fills the zoom view without overflowing it. */
function zoomFor(render: BorderRender): number {
  const zoom = Math.min(160 / render.tileHeight, 320 / render.tileWidth, 8);
  return Math.max(1, Math.floor(zoom * 2) / 2);
}

export function Playground({ entry }: { readonly entry: CatalogEntry }) {
  const { asset } = entry;
  const ids = useId();

  // Field text is kept separately from the last valid value, so the preview
  // stays on screen while someone is part-way through typing.
  const [colorText, setColorText] = useState(asset.color.default);
  const [color, setColor] = useState(asset.color.default.toLowerCase());
  const [motifText, setMotifText] = useState(String(asset.motifSize.default));
  const [motifSize, setMotifSize] = useState(asset.motifSize.default);
  const [preset, setPreset] = useState<WidthPreset>("768");

  const colorError = isHexColor(colorText)
    ? null
    : "Use a hex color in #RRGGBB format, e.g. #8B5E34.";
  const sizeError = motifError(motifText, asset.motifSize.min, asset.motifSize.max);
  const isDefault =
    color === asset.color.default.toLowerCase() && motifSize === asset.motifSize.default;

  const render = useMemo(
    () => renderBorder(asset, { color, motifSize }),
    [asset, color, motifSize],
  );
  const zoom = zoomFor(render);
  const settings: SnippetSettings = { color, motifSize };

  const tabs: CodeTab[] = [
    {
      id: "js",
      label: "JavaScript",
      fileName: "main.js",
      code: javascriptSnippet(entry, settings),
    },
    { id: "vue", label: "Vue", fileName: "PageBorder.vue", code: vueSnippet(entry, settings) },
    {
      id: "react",
      label: "React",
      fileName: "PageBorder.jsx",
      code: reactSnippet(entry, settings),
    },
    { id: "css", label: "CSS", fileName: "border.css", code: cssSnippet(render) },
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
    setColorText(asset.color.default);
    setColor(asset.color.default.toLowerCase());
    setMotifText(String(asset.motifSize.default));
    setMotifSize(asset.motifSize.default);
  }

  const presetWidth = WIDTH_PRESETS.find((p) => p.id === preset)?.width ?? null;

  return (
    <section className="grid gap-6" aria-labelledby={`${ids}-title`}>
      <div className="grid gap-2">
        <h2 id={`${ids}-title`}>Playground</h2>
        <p className="text-fg-muted">
          Adjust the color and size. The preview, code and exports all use these settings.
        </p>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
        <div className={cx(CARD, "grid gap-6 p-5")}>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-color`}>
              Color
            </label>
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
              {colorError ?? `Default ${asset.color.default}. One color slot per asset.`}
            </span>
          </div>

          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-size`}>
              Motif size (px)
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
                className={cx(INPUT_MONO, "w-26! flex-none")}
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
                `Width of one repeat unit. Allowed ${asset.motifSize.min}–${asset.motifSize.max}px.`}
            </span>
          </div>

          <dl className="m-0 grid grid-cols-2 gap-3 rounded-md bg-fill px-4 py-3 text-sm [&_dd]:m-0 [&_dd]:font-mono [&_dt]:text-xs [&_dt]:text-fg-muted">
            <div>
              <dt>Tile</dt>
              <dd>
                {formatPx(render.tileWidth)} × {formatPx(render.tileHeight)} px
              </dd>
            </div>
            <div>
              <dt>Color</dt>
              <dd>
                <code>{render.color}</code>
              </dd>
            </div>
          </dl>

          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={reset}
            disabled={
              isDefault &&
              colorText === asset.color.default &&
              motifText === String(asset.motifSize.default)
            }
          >
            Reset to defaults
          </button>
        </div>

        <div className="grid min-w-0 gap-6">
          <figure className="m-0 grid min-w-0 gap-3">
            <figcaption className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted">
              <span>One tile</span>
              <span>
                {formatPx(render.tileWidth)} × {formatPx(render.tileHeight)} px, magnified
              </span>
            </figcaption>
            <div
              className={cx(
                CANVAS,
                "grid min-h-55 grid-cols-[minmax(0,1fr)] place-items-center canvas-grid px-4 py-8",
              )}
            >
              <div
                className="justify-self-center bg-size-[100%_100%] bg-no-repeat outline-1 outline-border-control outline-dashed"
                role="img"
                aria-label={`One repeat tile of ${entry.nameEn}, magnified`}
                style={{
                  width: `min(100%, ${render.tileWidth * zoom}px)`,
                  aspectRatio: `${render.tileWidth} / ${render.tileHeight}`,
                  backgroundImage: render.backgroundImage,
                }}
              />
            </div>
          </figure>

          <figure className="m-0 grid min-w-0 gap-3">
            <figcaption className="flex flex-wrap items-center justify-between gap-3 text-sm text-fg-muted">
              <span id={`${ids}-repeat-label`}>Repeated at actual size</span>
              <div className={SEGMENT_TRACK} role="group" aria-label="Preview width">
                {WIDTH_PRESETS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={SEGMENT_ITEM}
                    aria-pressed={preset === option.id}
                    onClick={() => setPreset(option.id)}
                  >
                    {option.label}
                    {option.width ? <span className="sr-only"> pixels</span> : null}
                  </button>
                ))}
              </div>
            </figcaption>
            <div className={cx(CANVAS, "overflow-x-auto p-6")}>
              <div
                className="mx-auto overflow-hidden rounded-md border border-border bg-surface-raised shadow-sm transition-[width] duration-(--duration-base) ease-out"
                style={presetWidth ? { width: `${presetWidth}px` } : undefined}
              >
                <div
                  className="block w-full"
                  style={borderStyle(render)}
                  role="img"
                  aria-label={`${entry.nameEn} repeated across ${presetWidth ? `${presetWidth} pixels` : "the full width"}`}
                />
                <div className="grid gap-3 px-6 py-8" aria-hidden="true">
                  <span
                    className="block h-2.5 rounded-full bg-fill-hover"
                    style={{ width: "40%" }}
                  />
                  <span
                    className="block h-2.5 rounded-full bg-fill-hover"
                    style={{ width: "85%" }}
                  />
                  <span
                    className="block h-2.5 rounded-full bg-fill-hover"
                    style={{ width: "70%" }}
                  />
                </div>
                <div className="block w-full" style={borderStyle(render)} aria-hidden="true" />
              </div>
            </div>
          </figure>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
        <ExportPanel entry={entry} color={color} motifSize={motifSize} render={render} />
        <div className="grid min-w-0 gap-3">
          <h3 className="text-lg">Code</h3>
          <CodeTabs tabs={tabs} label="Code for these settings" />
        </div>
      </div>
    </section>
  );
}

function formatPx(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
}

type ExportFormat = "svg" | "png";
type ExportStatus = { kind: "idle" | "working" | "success" | "error"; message: string };

function ExportPanel({
  entry,
  color,
  motifSize,
  render,
}: {
  readonly entry: CatalogEntry;
  readonly color: string;
  readonly motifSize: number;
  readonly render: BorderRender;
}) {
  const ids = useId();
  const [format, setFormat] = useState<ExportFormat>("svg");
  const [widthText, setWidthText] = useState("1280");
  const [heightText, setHeightText] = useState("");
  const [transparent, setTransparent] = useState(true);
  const [background, setBackground] = useState("#ffffff");
  const [status, setStatus] = useState<ExportStatus>({ kind: "idle", message: "" });

  const autoHeight = Math.ceil(render.tileHeight);

  async function download() {
    try {
      const width = Number(widthText);
      const height = heightText.trim() === "" ? undefined : Number(heightText);
      const file = exportBorderSvg(entry.asset, {
        color,
        motifSize,
        width,
        ...(height === undefined ? {} : { height }),
      });
      const size = `${file.width} × ${file.height} px, ${file.tileCount} tiles`;
      if (format === "svg") {
        saveBlob(new Blob([file.svg], { type: file.mimeType }), file.fileName);
        setStatus({ kind: "success", message: `Saved ${file.fileName} (${size}).` });
        return;
      }
      const sizeProblem = checkPngSize(file.width, file.height);
      if (sizeProblem) {
        setStatus({ kind: "error", message: `${sizeProblem} Use SVG for larger sizes.` });
        return;
      }
      setStatus({ kind: "working", message: "Creating PNG…" });
      const blob = await svgToPng(
        file.svg,
        file.width,
        file.height,
        transparent ? null : background,
      );
      const fileName = file.fileName.replace(/\.svg$/, ".png");
      saveBlob(blob, fileName);
      setStatus({ kind: "success", message: `Saved ${fileName} (${size}).` });
    } catch (error) {
      setStatus({ kind: "error", message: describeError(error) });
    }
  }

  return (
    <form
      className={cx(CARD, "grid gap-4 p-5")}
      aria-labelledby={`${ids}-title`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void download();
      }}
    >
      <h3 id={`${ids}-title`} className="text-lg">
        Export
      </h3>

      <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
        <legend className={cx(FIELD_LABEL, "mb-2 p-0")}>Format</legend>
        <div className="grid grid-cols-2 rounded-md bg-fill p-1">
          {(["svg", "png"] as const).map((value) => (
            <label key={value} className="relative grid">
              <input
                type="radio"
                className="peer absolute inset-0 m-0 cursor-pointer opacity-0"
                name={`${ids}-format`}
                value={value}
                checked={format === value}
                onChange={() => setFormat(value)}
              />
              <span className="grid min-h-8 place-items-center rounded-sm text-sm font-semibold text-fg-muted peer-checked:bg-control-selected peer-checked:text-fg peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg">
                {value.toUpperCase()}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${ids}-width`}>
            Width (px)
          </label>
          <input
            id={`${ids}-width`}
            className={INPUT_MONO}
            type="number"
            inputMode="numeric"
            min={1}
            max={format === "png" ? PNG_LIMITS.maxDimension : 8192}
            step={1}
            required
            value={widthText}
            onChange={(event) => setWidthText(event.target.value)}
          />
        </div>
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${ids}-height`}>
            Height (px)
          </label>
          <input
            id={`${ids}-height`}
            className={INPUT_MONO}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            placeholder={`Auto (${autoHeight})`}
            value={heightText}
            onChange={(event) => setHeightText(event.target.value)}
            aria-describedby={`${ids}-height-help`}
          />
        </div>
      </div>
      <span id={`${ids}-height-help`} className={FIELD_HELP}>
        Leave height empty to fit one row. Extra height stays transparent.
      </span>

      {format === "png" ? (
        <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
          <legend className={cx(FIELD_LABEL, "mb-2 p-0")}>Background</legend>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4.5 accent-accent"
              checked={transparent}
              onChange={(event) => setTransparent(event.target.checked)}
            />
            Transparent
          </label>
          {!transparent ? (
            <div className="flex items-center gap-2">
              <input
                type="color"
                className={COLOR_INPUT}
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                aria-label="Background color"
              />
              <code>{background}</code>
            </div>
          ) : null}
        </fieldset>
      ) : (
        <p className={FIELD_HELP}>SVG exports are always transparent and scale without loss.</p>
      )}

      <button type="submit" className={buttonClass("primary")} disabled={status.kind === "working"}>
        Download {format.toUpperCase()}
      </button>
      <p
        className={
          status.kind === "error"
            ? STATUS_ERROR
            : status.kind === "success"
              ? STATUS_SUCCESS
              : STATUS
        }
        role="status"
        aria-live="polite"
      >
        {status.message}
      </p>
    </form>
  );
}
