"use client";
import { Label, useLabel } from "../../../components/LanguagePreview";
import { useId, useRef, useState } from "react";
import { exportBorderSvg, renderIcon } from "kbach-khmer";
import { CopyButton } from "../../../components/CopyButton";
import {
  CARD,
  FIELD,
  FIELD_HELP,
  INPUT_MONO,
  SELECT,
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import type { CatalogEntry } from "../../../lib/catalog";
import { describeError } from "../../../lib/errors";
import { dimensionIssue, exportPixels, saveBlob, svgToPng } from "../../../lib/export";

interface Props {
  readonly entry: CatalogEntry;
  readonly invalid: boolean;
  readonly color: string;
  readonly size: number;
  readonly tileHeight?: number;
  readonly copyText: string;
}

export function ExportPanel({ entry, color, size, tileHeight, invalid, copyText }: Props) {
  const id = useId();
  const label = useLabel();
  const options = useRef<HTMLDetailsElement>(null);
  function showOptions() {
    if (!options.current) return;
    options.current.open = true;
    options.current.querySelector("input")?.focus({ preventScroll: true });
    options.current.scrollIntoView({ block: "center" });
  }
  const [format, setFormat] = useState("svg");
  const [width, setWidth] = useState("1280");
  const [height, setHeight] = useState("");
  const [pngSize, setPngSize] = useState("");
  const [background, setBackground] = useState("#ffffff");
  const [transparent, setTransparent] = useState(true);
  const [status, setStatus] = useState<{
    kind: "error" | "working" | "success";
    text: string;
  } | null>(null);
  const [previous, setPrevious] = useState({ size, color });
  if (size !== previous.size || color !== previous.color) {
    setPrevious({ size, color });
    if (status?.kind !== "working") setStatus(null);
  }
  const png = format === "png";
  const icon = entry.kind === "icon";
  const side = png ? exportPixels(pngSize, size) : size;
  const w = icon ? side : exportPixels(width);
  const h = icon ? side : exportPixels(height, Math.ceil(tileHeight ?? 0));
  const sizeIssue =
    icon && (!Number.isInteger(side) || side < entry.asset.size.min || side > entry.asset.size.max)
      ? `Choose a whole size between ${entry.asset.size.min} and ${entry.asset.size.max} px.`
      : dimensionIssue(w, h, png);
  const issue = invalid ? "Correct the highlighted settings before exporting." : sizeIssue;
  const busy = status?.kind === "working";
  async function download() {
    if (issue || busy) return;
    try {
      const file =
        entry.kind === "icon"
          ? renderIcon(entry.asset, { size: w, color })
          : exportBorderSvg(entry.asset, { color, motifSize: size, width: w, height: h });
      setStatus({ kind: "working", text: "Preparing file…" });
      const blob = png
        ? await svgToPng(file.svg, w, h, transparent ? null : background)
        : new Blob([file.svg], { type: file.mimeType });
      const name = png ? file.fileName.replace(/\.svg$/, ".png") : file.fileName;
      saveBlob(blob, name);
      setStatus({ kind: "success", text: `Downloaded ${format.toUpperCase()} · ${w} × ${h} px` });
    } catch (error) {
      setStatus({ kind: "error", text: describeError(error) });
    }
  }
  return (
    <section aria-label="Export" className={cx(CARD, "grid min-w-0 gap-3 p-4 sm:p-5")}>
      <div className="export-dock">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-xs text-fg-muted">
            <a href="#credits">
              <Label id="Reuse terms" />
            </a>{" "}
            · {entry.reuseTerms || "No reuse rights granted"}
          </p>
          {(!icon || png) && (
            <button
              type="button"
              onClick={showOptions}
              className="min-h-6 shrink-0 cursor-pointer text-xs font-semibold text-link lg:hidden"
            >
              <Label id="Export settings" />
            </button>
          )}
        </div>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <CopyButton
            disabled={invalid}
            text={copyText}
            label={icon ? "SVG" : "CSS"}
            variant="secondary"
            size="md"
            className="px-2!"
          >
            {label(icon ? "Copy SVG" : "Copy CSS")}
          </CopyButton>
          <button
            type="button"
            className={buttonClass("primary", "md", "px-2!")}
            disabled={!!issue || busy}
            onClick={() => void download()}
            aria-label={`${label("Download")} ${format.toUpperCase()}`}
            aria-describedby={id}
          >
            <Label id="Download" />
          </button>
          <select
            className={cx(SELECT, "text-sm!")}
            value={format}
            disabled={busy}
            aria-label="Download format"
            onChange={(e) => {
              setFormat(e.target.value);
              setStatus(null);
            }}
          >
            <option value="svg">SVG</option>
            <option value="png">PNG</option>
          </select>
        </div>
        <p
          id={id}
          role="status"
          className={issue || status?.kind === "error" ? STATUS_ERROR : FIELD_HELP}
        >
          {issue ??
            status?.text ??
            `${w} × ${h} px · ${png && !transparent ? background : "Transparent"} · ${color}`}
        </p>
      </div>
      {(!icon || png) && (
        <details
          ref={options}
          className="rounded-md border border-border-subtle text-sm"
          onChange={() => {
            if (!busy) setStatus(null);
          }}
        >
          <summary className="cursor-pointer p-3 font-semibold">
            <Label id="Export settings" />
          </summary>
          <div className="grid gap-3 border-t border-border-subtle p-3">
            {icon ? (
              <label className={FIELD}>
                PNG size (px)
                <input
                  className={INPUT_MONO}
                  type="text"
                  inputMode="numeric"
                  aria-invalid={!!sizeIssue}
                  aria-describedby={id}
                  value={pngSize}
                  placeholder={String(size)}
                  onChange={(e) => setPngSize(e.target.value)}
                />
              </label>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <label className={FIELD}>
                  Width (px)
                  <input
                    className={INPUT_MONO}
                    type="text"
                    inputMode="numeric"
                    aria-invalid={!!sizeIssue}
                    aria-describedby={id}
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                  />
                </label>
                <label className={FIELD}>
                  Height (px)
                  <input
                    className={INPUT_MONO}
                    type="text"
                    inputMode="numeric"
                    aria-invalid={!!sizeIssue}
                    aria-describedby={id}
                    placeholder={`Auto (${Math.ceil(tileHeight ?? 0)})`}
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                  />
                </label>
              </div>
            )}
            {png && (
              <>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={transparent}
                    onChange={(e) => setTransparent(e.target.checked)}
                  />
                  Transparent background
                </label>
                {!transparent && (
                  <label className="flex items-center gap-2">
                    Background
                    <input
                      type="color"
                      value={background}
                      onChange={(e) => setBackground(e.target.value)}
                    />
                    {background}
                  </label>
                )}
              </>
            )}
          </div>
        </details>
      )}
      <p className="text-sm text-fg-muted">
        By {entry.creator || "unknown creator"} · <a href="#credits">View credits</a>
      </p>
    </section>
  );
}
