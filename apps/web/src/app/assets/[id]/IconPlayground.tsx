"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";
import { isHexColor, renderIcon, type IconRender } from "kbach-khmer";
import { CodeTabs, type CodeTab } from "../../../components/CodeTabs";
import { CopyButton } from "../../../components/CopyButton";
import { StatusBadge } from "../../../components/StatusBadge";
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
import { PURPOSE_LABEL, hasPackageExport, type IconEntry } from "../../../lib/catalog";
import { describeError } from "../../../lib/errors";
import { saveBlob, svgToPng } from "../../../lib/export";
import { iconAccessibilitySnippet, iconJavascriptSnippet } from "../../../lib/snippets";

/** Size presets offered on the page, in CSS pixels. */
const SIZE_PRESETS: readonly number[] = [16, 24, 32, 48];

/** On-screen size of the enlarged preview, in CSS pixels. */
const ENLARGED = 176;

/** Paints a rendered icon as a background image at a fixed box size. */
function iconBox(render: IconRender, box: number): CSSProperties {
  return {
    width: box,
    height: box,
    backgroundImage: render.dataUrl,
    backgroundSize: "100% 100%",
    backgroundRepeat: "no-repeat",
  };
}

interface IconPlaygroundProps {
  readonly entry: IconEntry;
  /** Starting color (lowercase `#rrggbb`), e.g. from a shared link. Defaults to the asset's. */
  readonly initialColor?: string | null;
}

/**
 * Icon workspace: see it, size it, color it, use it. The enlarged preview and
 * the actual-size samples come first; the size presets sit directly below, so
 * both are on the first screen of a phone.
 */
export function IconPlayground({ entry, initialColor }: IconPlaygroundProps) {
  const { asset } = entry;
  const ids = useId();
  const defaultColor = asset.color.default.toLowerCase();
  const startColor =
    initialColor && isHexColor(initialColor) ? initialColor.toLowerCase() : defaultColor;
  const presets = useMemo(
    () => SIZE_PRESETS.filter((s) => s >= asset.size.min && s <= asset.size.max),
    [asset],
  );

  const [size, setSize] = useState<number>(asset.size.default);
  // Field text is kept apart from the last valid color, so the preview stays
  // on screen while someone is part-way through typing.
  const [colorText, setColorText] = useState(startColor);
  const [color, setColor] = useState(startColor);

  const colorError = isHexColor(colorText)
    ? null
    : "Use a hex color in #RRGGBB format, e.g. #8B5E34.";
  const invalid = colorError !== null;
  const isDefault = colorText.toLowerCase() === defaultColor && size === asset.size.default;

  // One render per size; every preview, copy and download uses these.
  const renders = useMemo(
    () => new Map(presets.map((s) => [s, renderIcon(asset, { size: s, color })])),
    [asset, color, presets],
  );
  const render = renders.get(size) ?? renderIcon(asset, { size, color });

  // A package import example only exists for assets the package exports.
  const tabs: CodeTab[] = [
    ...(hasPackageExport(entry)
      ? [
          {
            id: "js",
            label: "JavaScript",
            fileName: "main.js",
            code: iconJavascriptSnippet(entry, { size, color }),
          },
        ]
      : []),
    {
      id: "a11y",
      label: "Accessible HTML",
      fileName: "index.html",
      code: iconAccessibilitySnippet(entry, render.svg),
    },
    { id: "svg", label: "SVG", fileName: render.fileName, code: render.svg },
  ];

  function onColorText(value: string) {
    setColorText(value);
    if (isHexColor(value)) setColor(value.toLowerCase());
  }

  function reset() {
    setColorText(defaultColor);
    setColor(defaultColor);
    setSize(asset.size.default);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-8 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,360px)]">
      {/* 1. The icon: enlarged, then at actual size. */}
      <figure className="m-0 grid min-w-0 gap-3 lg:col-start-1 lg:row-start-1">
        <div
          className={cx(
            CANVAS,
            "grid grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-8 sm:p-8",
          )}
        >
          <div className="grid justify-items-center gap-2">
            <div
              className="rounded-md bg-surface-raised p-3 outline-1 outline-border-subtle"
              role="img"
              aria-label={`${entry.nameEn} in ${color}, enlarged`}
            >
              <div style={iconBox(render, ENLARGED)} className="max-sm:size-36!" />
            </div>
            <span className="font-mono text-xs text-fg-muted">Enlarged</span>
          </div>

          <div className="grid gap-2">
            <span className="text-xs font-semibold text-fg-muted sm:text-center">Actual size</span>
            <ul
              className="m-0 flex list-none items-end justify-between gap-2 p-0 sm:justify-center sm:gap-5"
              aria-label={`${entry.nameEn} at actual size`}
            >
              {presets.map((s) => {
                const sample = renders.get(s);
                if (!sample) return null;
                const selected = s === size;
                return (
                  <li key={s} className="grid justify-items-center gap-1.5">
                    <div
                      className={cx(
                        "grid size-16 place-items-center rounded-md",
                        selected
                          ? "bg-surface-raised outline-2 outline-fg"
                          : "outline-1 outline-border-subtle",
                      )}
                    >
                      <div
                        style={iconBox(sample, s)}
                        role="img"
                        aria-label={`${s} pixels${selected ? ", selected" : ""}`}
                      />
                    </div>
                    <span
                      className={cx(
                        "font-mono text-xs",
                        selected ? "font-semibold text-fg" : "text-fg-muted",
                      )}
                      aria-hidden="true"
                    >
                      {s} px
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        <figcaption className="text-xs text-fg-muted">
          <span className="font-mono">
            {size} × {size} px · {color} · transparent
          </span>{" "}
          · The outlined sample is the selected size at actual size; the enlarged view is for detail
          only.
        </figcaption>
      </figure>

      {/* 2 and 3. Size, color, then export. Beside the preview on wide screens. */}
      <div className="grid min-w-0 gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <section className={cx(CARD, "grid gap-4 p-4 sm:p-5")} aria-labelledby={`${ids}-adjust`}>
          <h2 id={`${ids}-adjust`} className="sr-only">
            Adjust
          </h2>
          <div className={FIELD}>
            <div className="flex min-h-8 items-center justify-between gap-3">
              <span id={`${ids}-size`} className={FIELD_LABEL}>
                Size
              </span>
              <button
                type="button"
                className={buttonClass("ghost", "sm")}
                onClick={reset}
                disabled={isDefault}
              >
                Reset to defaults
              </button>
            </div>
            <div
              className={cx(SEGMENT_TRACK, "grid! w-full grid-cols-4")}
              role="group"
              aria-labelledby={`${ids}-size`}
            >
              {presets.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={cx(SEGMENT_ITEM, "min-h-10!")}
                  aria-pressed={s === size}
                  onClick={() => setSize(s)}
                >
                  {s} px
                </button>
              ))}
            </div>
            <span className={FIELD_HELP}>
              Width and height in CSS pixels. Downloads use this size.
            </span>
          </div>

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
              {colorError ?? `One color for the whole icon. Default ${defaultColor}.`}
            </span>
          </div>
        </section>

        <IconExportPanel invalid={invalid} entry={entry} render={render} color={color} />
      </div>

      {/* 4. Use it: code for the same settings. */}
      <section
        className="grid min-w-0 gap-3 pt-4 lg:col-start-1 lg:row-start-2 lg:pt-2"
        aria-labelledby={`${ids}-code`}
      >
        <div className="grid gap-1">
          <h2 id={`${ids}-code`} className="text-lg">
            Code
          </h2>
          {hasPackageExport(entry) ? null : (
            <p className="text-sm text-fg-muted">
              This icon has no package export, so there is no import example. Use the SVG markup or
              the downloads.
            </p>
          )}
          <p className="text-sm text-fg-muted">
            Uses the size and color above. The HTML example shows the icon hidden from assistive
            technology next to visible text, and alone in a button that carries the accessible name.
          </p>
        </div>
        {invalid ? (
          <p role="status" className={STATUS_ERROR}>
            Correct the settings above to copy code.
          </p>
        ) : (
          <CodeTabs tabs={tabs} label="Code for these settings" wrap />
        )}
      </section>
    </div>
  );
}

type ExportStatus = { kind: "idle" | "working" | "success" | "error"; message: string };

function IconExportPanel({
  invalid,
  entry,
  render,
  color,
}: {
  readonly entry: IconEntry;
  readonly invalid: boolean;
  readonly render: IconRender;
  readonly color: string;
}) {
  const ids = useId();
  const { asset } = entry;
  const [pngText, setPngText] = useState("");
  const [status, setStatus] = useState<ExportStatus>({ kind: "idle", message: "" });

  // Empty means "same as the selected size": a 24 px selection gives 24 × 24.
  const pngSize = pngText.trim() === "" ? render.size : Number(pngText);
  const pngError =
    Number.isInteger(pngSize) && pngSize >= asset.size.min && pngSize <= asset.size.max
      ? null
      : `PNG size must be a whole number from ${asset.size.min} to ${asset.size.max}.`;

  function downloadSvg() {
    if (invalid) return;
    saveBlob(new Blob([render.svg], { type: render.mimeType }), render.fileName);
    setStatus({
      kind: "success",
      message: `Saved ${render.fileName} (${render.size} × ${render.size} px).`,
    });
  }

  async function downloadPng() {
    if (invalid) return;
    if (pngError) {
      setStatus({ kind: "error", message: pngError });
      return;
    }
    try {
      setStatus({ kind: "working", message: "Creating PNG…" });
      // Draw at the PNG size from the same renderer, so edges stay sharp.
      const file = pngSize === render.size ? render : renderIcon(asset, { size: pngSize, color });
      const blob = await svgToPng(file.svg, file.width, file.height, null);
      const fileName = file.fileName.replace(/\.svg$/, ".png");
      saveBlob(blob, fileName);
      setStatus({
        kind: "success",
        message: `Saved ${fileName} (${file.width} × ${file.height} px, transparent).`,
      });
    } catch (error) {
      setStatus({ kind: "error", message: describeError(error) });
    }
  }

  return (
    <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby={`${ids}-title`}>
      <h2 id={`${ids}-title`} className="sr-only">
        Export
      </h2>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={buttonClass("primary", "md", "w-full")}
          onClick={downloadSvg}
          disabled={invalid}
          aria-describedby={`${ids}-summary`}
        >
          Download SVG
        </button>
        <button
          type="button"
          className={buttonClass("primary", "md", "w-full")}
          onClick={() => void downloadPng()}
          disabled={invalid || !!pngError || status.kind === "working"}
          aria-describedby={`${ids}-summary`}
        >
          Download PNG
        </button>
        <CopyButton
          disabled={invalid}
          text={render.svg}
          label="SVG markup"
          variant="secondary"
          size="md"
          className="col-span-2 w-full"
        >
          Copy SVG
        </CopyButton>
      </div>
      <p id={`${ids}-summary`} className={FIELD_HELP}>
        SVG {render.size} × {render.size} px · PNG {pngError ? "?" : `${pngSize} × ${pngSize}`} px ·{" "}
        {color} · transparent background.
      </p>
      <p
        className={
          status.kind === "error"
            ? STATUS_ERROR
            : status.kind === "success"
              ? cx(STATUS_SUCCESS, "break-all")
              : STATUS
        }
        role="status"
        aria-live="polite"
      >
        {status.message}
      </p>

      <details className="group rounded-md border border-border-subtle">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          PNG export size
          <span
            aria-hidden="true"
            className="text-fg-muted transition-transform duration-(--duration-fast) group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="grid gap-2 border-t border-border-subtle p-3">
          <label className={FIELD_LABEL} htmlFor={`${ids}-png`}>
            PNG width and height (px)
          </label>
          <input
            id={`${ids}-png`}
            className={INPUT_MONO}
            type="number"
            inputMode="numeric"
            min={asset.size.min}
            max={asset.size.max}
            step={1}
            placeholder={`Same as selected (${render.size})`}
            value={pngText}
            onChange={(event) => setPngText(event.target.value)}
            aria-invalid={pngText.trim() !== "" && pngError ? true : undefined}
            aria-describedby={`${ids}-png-help`}
          />
          <span
            id={`${ids}-png-help`}
            className={pngText.trim() !== "" && pngError ? STATUS_ERROR : FIELD_HELP}
          >
            {pngText.trim() !== "" && pngError
              ? pngError
              : `Leave empty to match the selected size. For high-density screens, try ${Math.min(render.size * 2, asset.size.max)}.`}
          </span>
        </div>
      </details>

      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-border-subtle pt-3 text-xs text-fg-muted [&_dd]:m-0 [&_dt]:font-semibold [&_dt]:text-fg">
        <dt>Creator</dt>
        <dd>
          {entry.creator || "Not recorded"}.
          {entry.isDevelopmentFixture ? " A development fixture, not Khmer artwork." : ""}
        </dd>
        <dt>Review</dt>
        <dd>
          <StatusBadge status={asset.review.status} />
        </dd>
        <dt>Purpose</dt>
        <dd>{PURPOSE_LABEL[asset.purpose]}</dd>
        <dt>Reuse</dt>
        <dd>
          {entry.reuseTerms ?? "Not decided. Nothing on this site grants reuse rights."}{" "}
          <a href="#credits">Details</a>
        </dd>
      </dl>
    </section>
  );
}
