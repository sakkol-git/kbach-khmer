"use client";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { exportBorderSvg, renderIcon } from "kbach-khmer";
import { CopyButton } from "../../../components/CopyButton";
import { OriginalText } from "../../../components/OriginalText";
import { FIELD, FIELD_HELP, INPUT_MONO, STATUS_ERROR, buttonClass } from "../../../components/ui";
import type { CatalogEntry } from "../../../lib/catalog";
import { describeError, type ErrorDescription } from "../../../lib/errors";
import { dimensionIssue, exportPixels, saveBlob, svgToPng } from "../../../lib/export";

const FORMATS = ["svg", "png"] as const;

type Status =
  | { readonly kind: "working" }
  | {
      readonly kind: "success";
      readonly format: string;
      readonly width: number;
      readonly height: number;
    }
  | ({ readonly kind: "error" } & ErrorDescription);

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
  const t = useTranslations("asset.export");
  const errors = useTranslations("errors.library");
  const english = useLocale() === "en";
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<(typeof FORMATS)[number]>("svg");
  const [width, setWidth] = useState("1280");
  const [height, setHeight] = useState("");
  const [pngSize, setPngSize] = useState("");
  const [background, setBackground] = useState("#ffffff");
  const [transparent, setTransparent] = useState(true);
  const [status, setStatus] = useState<Status | null>(null);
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
  const outside =
    icon && (!Number.isInteger(side) || side < entry.asset.size.min || side > entry.asset.size.max);
  const dimension = dimensionIssue(w, h, png);
  const sizeIssue = outside
    ? t("issue.iconSize", { min: entry.asset.size.min, max: entry.asset.size.max })
    : dimension && t(`issue.${dimension.key}`, { max: dimension.max });
  const issue = invalid ? t("issue.settings") : sizeIssue;
  const busy = status?.kind === "working";
  async function download() {
    if (issue || busy) return;
    try {
      const file =
        entry.kind === "icon"
          ? renderIcon(entry.asset, { size: w, color })
          : exportBorderSvg(entry.asset, { color, motifSize: size, width: w, height: h });
      setStatus({ kind: "working" });
      const blob = png
        ? await svgToPng(file.svg, w, h, transparent ? null : background)
        : new Blob([file.svg], { type: file.mimeType });
      const name = png ? file.fileName.replace(/\.svg$/, ".png") : file.fileName;
      saveBlob(blob, name);
      setStatus({ kind: "success", format: format.toUpperCase(), width: w, height: h });
    } catch (error) {
      setStatus({ kind: "error", ...describeError(error) });
    }
  }
  function statusText() {
    if (status?.kind === "working") return t("working");
    if (status?.kind === "success") {
      return t("done", { format: status.format, width: status.width, height: status.height });
    }
    if (status?.kind === "error") {
      // The library's English is more precise than the text for its kind of error.
      if (english) return status.detail ?? errors(status.key);
      return (
        <>
          {errors(status.key)} {status.detail && <span lang="en">{status.detail}</span>}
        </>
      );
    }
    return png && !transparent
      ? t("summaryOn", { width: w, height: h, background, color })
      : t("summary", { width: w, height: h, color });
  }
  return (
    <section
      aria-label={t("label")}
      className="export-dock lg:border-t lg:border-border-subtle lg:pt-6"
    >
      <p className="min-w-0 text-caption text-fg-muted lg:hidden">
        {t.rich("terms", {
          link: (chunks) => <a href="#credits">{chunks}</a>,
          terms: () =>
            entry.reuseTerms ? <OriginalText>{entry.reuseTerms}</OriginalText> : t("noTerms"),
        })}
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 lg:grid-cols-2">
        <button
          type="button"
          className={buttonClass("primary", "standard", "px-2! lg:col-span-2")}
          disabled={!!issue || busy}
          onClick={() => void download()}
          aria-describedby={`${id}-status`}
        >
          <span>{t("download", { format: format.toUpperCase() })}</span>
        </button>
        <button
          type="button"
          className={buttonClass("secondary", "standard", "px-3!")}
          aria-expanded={open}
          aria-controls={`${id}-options`}
          onClick={() => setOpen(!open)}
        >
          {t("options")}
        </button>
        <CopyButton
          disabled={invalid}
          text={copyText}
          label={icon ? "SVG" : "CSS"}
          variant="secondary"
          size="standard"
          className="px-3!"
        >
          {icon ? t("copySvg") : t("copyCss")}
        </CopyButton>
      </div>
      <p
        id={`${id}-status`}
        role="status"
        className={issue || status?.kind === "error" ? STATUS_ERROR : FIELD_HELP}
      >
        {issue ?? statusText()}
      </p>
      <div
        id={`${id}-options`}
        hidden={!open}
        className="rounded-panel border border-border p-4 text-small"
        onChange={() => {
          if (!busy) setStatus(null);
        }}
      >
        <div className="grid gap-4">
          <div role="group" aria-label={t("format")} className="grid grid-cols-2 gap-2">
            {FORMATS.map((option) => (
              <button
                key={option}
                type="button"
                className="choice"
                aria-pressed={format === option}
                disabled={busy}
                onClick={() => {
                  setFormat(option);
                  setStatus(null);
                }}
              >
                {option.toUpperCase()}
              </button>
            ))}
          </div>
          {icon && !png ? (
            <p className="text-fg-muted">{t("svgSize")}</p>
          ) : icon ? (
            <label className={FIELD}>
              {t("pngSize")}
              <input
                className={INPUT_MONO}
                type="text"
                inputMode="numeric"
                aria-invalid={!!sizeIssue}
                aria-describedby={`${id}-status`}
                value={pngSize}
                placeholder={String(size)}
                onChange={(e) => setPngSize(e.target.value)}
              />
            </label>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className={FIELD}>
                {t("width")}
                <input
                  className={INPUT_MONO}
                  type="text"
                  inputMode="numeric"
                  aria-invalid={!!sizeIssue}
                  aria-describedby={`${id}-status`}
                  value={width}
                  onChange={(e) => setWidth(e.target.value)}
                />
              </label>
              <label className={FIELD}>
                {t("height")}
                <input
                  className={INPUT_MONO}
                  type="text"
                  inputMode="numeric"
                  aria-invalid={!!sizeIssue}
                  aria-describedby={`${id}-status`}
                  placeholder={t("auto", { height: Math.ceil(tileHeight ?? 0) })}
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
                {t("transparent")}
              </label>
              {!transparent && (
                <label className="flex items-center gap-2">
                  {t("background")}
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
      </div>
    </section>
  );
}
