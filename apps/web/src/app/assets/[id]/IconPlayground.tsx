"use client";

import { Label } from "../../../components/LanguagePreview";
import { Preview } from "./Preview";
import { ExportPanel } from "./ExportPanel";
import { useId, useMemo, useState, type CSSProperties } from "react";
import { isHexColor, renderIcon, type IconRender } from "kbach-khmer";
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
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import { hasPackageExport, type IconEntry } from "../../../lib/catalog";
import { iconAccessibilitySnippet, iconJavascriptSnippet } from "../../../lib/snippets";

import { ICON_SIZE_PRESETS } from "../../../lib/playground-link";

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
  readonly initialSize?: number;
  readonly initialColor?: string | null;
}

/**
 * Icon workspace: see it, size it, color it, use it. The enlarged preview and
 * the actual-size samples come first; the size presets sit directly below, so
 * both are on the first screen of a phone.
 */
export function IconPlayground({ entry, initialSize, initialColor }: IconPlaygroundProps) {
  const { asset } = entry;
  const ids = useId();
  const defaultColor = asset.color.default.toLowerCase();
  const startColor =
    initialColor && isHexColor(initialColor) ? initialColor.toLowerCase() : defaultColor;
  const presets = useMemo(
    () => ICON_SIZE_PRESETS.filter((s) => s >= asset.size.min && s <= asset.size.max),
    [asset],
  );

  const [size, setSize] = useState<number>(initialSize ?? asset.size.default);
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
      <figure className="m-0 grid min-w-0 gap-2 lg:col-start-1 lg:row-start-1">
        <Preview color={color} size={size} invalid={invalid}>
          <div
            className={cx(
              CANVAS,
              "preview-surface grid grid-cols-[minmax(0,1fr)] gap-2 p-3 md:grid-cols-[auto_minmax(0,1fr)] md:items-center md:gap-4 md:p-6",
            )}
          >
            <div className="grid justify-items-center gap-2">
              <div
                className="rounded-md p-1"
                role="img"
                aria-label={`${entry.nameEn} in ${color}, enlarged`}
              >
                <div style={iconBox(render, ENLARGED)} className="max-md:size-20!" />
              </div>
              <span className="sr-only">Enlarged</span>
            </div>

            <div className="grid gap-2">
              <span className="sr-only">Actual size</span>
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
                      <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={`Choose ${s} px`}
                        onClick={() => setSize(s)}
                        className="grid cursor-pointer justify-items-center gap-1.5"
                      >
                        <span
                          className={cx(
                            "grid size-13 place-items-center rounded-md",
                            selected
                              ? "outline-2 outline-current"
                              : "outline-1 outline-border-subtle",
                          )}
                        >
                          <span
                            style={iconBox(sample, s)}
                            role="img"
                            aria-label={`${s} pixels${selected ? ", selected" : ""}`}
                          />
                        </span>
                        <span
                          className={cx(
                            "font-mono text-xs",
                            selected ? "font-semibold" : "font-normal",
                          )}
                          aria-hidden="true"
                        >
                          {s} px
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </Preview>
        <figcaption className="text-xs text-fg-muted">
          <span className="font-mono">
            {size} × {size} px · {color} · transparent
          </span>
        </figcaption>
      </figure>

      {/* 2 and 3. Size, color, then export. Beside the preview on wide screens. */}
      <div className="grid min-w-0 gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby={`${ids}-adjust`}>
          <h2 id={`${ids}-adjust`} className="sr-only">
            Adjust
          </h2>
          <div className={FIELD}>
            <div className="flex min-h-8 items-center justify-between gap-3">
              <span id={`${ids}-size`} className={FIELD_LABEL}>
                <Label id="Size" />
              </span>
              <button
                type="button"
                className={buttonClass("ghost", "sm")}
                onClick={reset}
                disabled={isDefault}
              >
                <Label id="Reset" />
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
              <Label id="Color" />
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

        <ExportPanel
          invalid={invalid}
          entry={entry}
          color={color}
          size={size}
          copyText={render.svg}
        />
      </div>

      {/* 4. Use it: code for the same settings. */}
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
