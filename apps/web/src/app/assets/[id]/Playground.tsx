"use client";

import { useId, useMemo, useState } from "react";
import { exportBorderSvg, isHexColor, renderBorder, type BorderRender } from "kbach-khmer";
import { borderStyle } from "../../../components/BorderStrip";
import { CodeTabs, type CodeTab } from "../../../components/CodeTabs";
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
import styles from "./asset.module.css";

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
    <section className={styles.playground} aria-labelledby={`${ids}-title`}>
      <div className={styles.playgroundHeader}>
        <h2 id={`${ids}-title`}>Playground</h2>
        <p className="muted">
          Adjust the color and size. The preview, code and exports all use these settings.
        </p>
      </div>

      <div className={styles.workbench}>
        <div className={`card ${styles.controls}`}>
          <div className="field">
            <label className="field__label" htmlFor={`${ids}-color`}>
              Color
            </label>
            <div className={styles.colorRow}>
              <input
                type="color"
                value={color}
                onChange={(event) => onColorText(event.target.value)}
                aria-label="Color picker"
              />
              <input
                id={`${ids}-color`}
                className="input input--mono"
                value={colorText}
                onChange={(event) => onColorText(event.target.value.trim())}
                aria-invalid={colorError ? true : undefined}
                aria-describedby={`${ids}-color-msg`}
                spellCheck={false}
                autoComplete="off"
                maxLength={7}
              />
            </div>
            <span
              id={`${ids}-color-msg`}
              className={colorError ? "status status--error" : "field__help"}
            >
              {colorError ?? `Default ${asset.color.default}. One color slot per asset.`}
            </span>
          </div>

          <div className="field">
            <label className="field__label" htmlFor={`${ids}-size`}>
              Motif size (px)
            </label>
            <div className={styles.sizeRow}>
              <input
                type="range"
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
                className={`input input--mono ${styles.sizeInput}`}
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
            <span
              id={`${ids}-size-msg`}
              className={sizeError ? "status status--error" : "field__help"}
            >
              {sizeError ??
                `Width of one repeat unit. Allowed ${asset.motifSize.min}–${asset.motifSize.max}px.`}
            </span>
          </div>

          <dl className={styles.readout}>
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
            className="button button--secondary"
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

        <div className={styles.previews}>
          <figure className={styles.figure}>
            <figcaption className={styles.figcaption}>
              <span>One tile</span>
              <span>
                {formatPx(render.tileWidth)} × {formatPx(render.tileHeight)} px, magnified
              </span>
            </figcaption>
            <div className={`canvas canvas--grid ${styles.zoomStage}`}>
              <div
                className={styles.zoomTile}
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

          <figure className={styles.figure}>
            <figcaption className={styles.figcaption}>
              <span id={`${ids}-repeat-label`}>Repeated at actual size</span>
              <div className="tabs__list" role="group" aria-label="Preview width">
                {WIDTH_PRESETS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="tabs__tab"
                    aria-pressed={preset === option.id}
                    onClick={() => setPreset(option.id)}
                  >
                    {option.label}
                    {option.width ? <span className="visually-hidden"> pixels</span> : null}
                  </button>
                ))}
              </div>
            </figcaption>
            <div className={`canvas ${styles.repeatStage}`}>
              <div
                className={styles.mockPage}
                style={presetWidth ? { width: `${presetWidth}px` } : undefined}
              >
                <div
                  className="ornament"
                  style={borderStyle(render)}
                  role="img"
                  aria-label={`${entry.nameEn} repeated across ${presetWidth ? `${presetWidth} pixels` : "the full width"}`}
                />
                <div className={styles.mockContent} aria-hidden="true">
                  <span className={styles.mockLine} style={{ width: "40%" }} />
                  <span className={styles.mockLine} style={{ width: "85%" }} />
                  <span className={styles.mockLine} style={{ width: "70%" }} />
                </div>
                <div className="ornament" style={borderStyle(render)} aria-hidden="true" />
              </div>
            </div>
          </figure>
        </div>
      </div>

      <div className={styles.lower}>
        <ExportPanel entry={entry} color={color} motifSize={motifSize} render={render} />
        <div className={styles.code}>
          <h3>Code</h3>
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
      className={`card ${styles.exportPanel}`}
      aria-labelledby={`${ids}-title`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void download();
      }}
    >
      <h3 id={`${ids}-title`}>Export</h3>

      <fieldset className={styles.fieldset}>
        <legend className="field__label">Format</legend>
        <div className={styles.segmented}>
          {(["svg", "png"] as const).map((value) => (
            <label key={value} className={styles.segment}>
              <input
                type="radio"
                name={`${ids}-format`}
                value={value}
                checked={format === value}
                onChange={() => setFormat(value)}
              />
              <span>{value.toUpperCase()}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.dimensions}>
        <div className="field">
          <label className="field__label" htmlFor={`${ids}-width`}>
            Width (px)
          </label>
          <input
            id={`${ids}-width`}
            className="input input--mono"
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
        <div className="field">
          <label className="field__label" htmlFor={`${ids}-height`}>
            Height (px)
          </label>
          <input
            id={`${ids}-height`}
            className="input input--mono"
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
      <span id={`${ids}-height-help`} className="field__help">
        Leave height empty to fit one row. Extra height stays transparent.
      </span>

      {format === "png" ? (
        <fieldset className={styles.fieldset}>
          <legend className="field__label">Background</legend>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={transparent}
              onChange={(event) => setTransparent(event.target.checked)}
            />
            Transparent
          </label>
          {!transparent ? (
            <div className={styles.colorRow}>
              <input
                type="color"
                value={background}
                onChange={(event) => setBackground(event.target.value)}
                aria-label="Background color"
              />
              <code>{background}</code>
            </div>
          ) : null}
        </fieldset>
      ) : (
        <p className="field__help">SVG exports are always transparent and scale without loss.</p>
      )}

      <button type="submit" className="button button--primary" disabled={status.kind === "working"}>
        Download {format.toUpperCase()}
      </button>
      <p
        className={
          status.kind === "error"
            ? "status status--error"
            : status.kind === "success"
              ? "status status--success"
              : "status"
        }
        role="status"
        aria-live="polite"
      >
        {status.message}
      </p>
    </form>
  );
}
