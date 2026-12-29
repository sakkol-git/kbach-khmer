"use client";

import { Label } from "../../../components/LanguagePreview";
import { Stage } from "./Stage";
import { ColorField } from "./ColorField";
import type { AssetSlots } from "./AssetDetail";
import { ExportPanel } from "./ExportPanel";
import { useId, useMemo, useState, type CSSProperties } from "react";
import { isHexColor, renderIcon, type IconRender } from "kbach-khmer";
import { CodeTabs, type CodeTab } from "../../../components/CodeTabs";
import { FIELD_HELP, FIELD_LABEL, STATUS_ERROR, buttonClass } from "../../../components/ui";
import { DEFAULT_COLOR } from "../../../lib/artwork";
import { hasPackageExport, type IconEntry } from "../../../lib/catalog";
import {
  iconAccessibilitySnippet,
  iconJavascriptSnippet,
  serverIconSnippet,
} from "../../../lib/snippets";
import { publicAssetUrl } from "../../../lib/api/public";
import { ServerCodeNote } from "./ServerCodeNote";

import { ICON_SIZE_PRESETS } from "../../../lib/playground-link";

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
  readonly slots: AssetSlots;
  /** Starting color (lowercase `#rrggbb`), e.g. from a shared link. Defaults to the asset's. */
  readonly initialSize?: number;
  readonly initialColor?: string | null;
}

/**
 * Icon page, laid out like the border page: large artwork with its actual
 * sizes, controls beside it, then code and the record.
 */
export function IconPlayground({ entry, slots, initialSize, initialColor }: IconPlaygroundProps) {
  const { asset } = entry;
  const ids = useId();
  const startColor =
    initialColor && isHexColor(initialColor) ? initialColor.toLowerCase() : DEFAULT_COLOR;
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
  const isDefault = colorText.toLowerCase() === DEFAULT_COLOR && size === asset.size.default;

  // One render per size; every preview, copy and download uses these.
  const renders = useMemo(
    () => new Map(presets.map((s) => [s, renderIcon(asset, { size: s, color })])),
    [asset, color, presets],
  );
  const render = renders.get(size) ?? renderIcon(asset, { size, color });

  // Assets outside the package are loaded from the catalog server instead of imported.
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
      : [
          {
            id: "js",
            label: "JavaScript",
            fileName: "main.js",
            code: serverIconSnippet(publicAssetUrl(entry.id), entry, { size, color }),
          },
        ]),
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
    setColorText(DEFAULT_COLOR);
    setColor(DEFAULT_COLOR);
    setSize(asset.size.default);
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
          actual={
            <div className="grid gap-2 print:hidden">
              <span className="text-small text-fg-muted">
                Actual size, {size} × {size} px selected
              </span>
              <ul
                className="m-0 -ml-2 flex list-none items-end gap-2 p-0 sm:gap-4"
                aria-label={`${entry.nameEn} at actual size`}
              >
                {presets.map((s) => {
                  const sample = renders.get(s);
                  if (!sample) return null;
                  return (
                    <li key={s}>
                      <button
                        type="button"
                        aria-pressed={s === size}
                        aria-label={`Choose ${s} px`}
                        onClick={() => setSize(s)}
                        className="grid h-20 min-w-16 cursor-pointer content-between justify-items-center rounded-control px-2 pt-2 pb-1 text-small text-fg-muted hover:bg-fill aria-pressed:text-fg aria-pressed:outline-2 aria-pressed:outline-current"
                      >
                        <span className="grid h-12 place-items-center">
                          <span style={iconBox(sample, s)} />
                        </span>
                        <span aria-hidden="true">{s} px</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          }
        />

        <div className="asset-panel">
          {slots.title}
          <p className="hidden font-mono text-small print:block">
            {color}, {size} px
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
              help={`One color for the whole icon. Without a color, the package uses ${asset.color.default.toLowerCase()}.`}
              onText={onColorText}
            />
            <div className="grid min-w-0 gap-2">
              <span id={`${ids}-size`} className={FIELD_LABEL}>
                <Label id="Size" />
              </span>
              <div className="grid grid-cols-4 gap-2" role="group" aria-labelledby={`${ids}-size`}>
                {presets.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="choice"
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
          </section>
          <div className="contents print:hidden">
            <ExportPanel
              invalid={invalid}
              entry={entry}
              color={color}
              size={size}
              copyText={render.svg}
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
            {hasPackageExport(entry) ? null : <ServerCodeNote />}
            <p className="text-small text-fg-muted">
              Uses the size and color above. The HTML example shows the icon hidden from assistive
              technology next to visible text, and alone in a button that carries the accessible
              name.
            </p>
            {invalid ? (
              <p role="status" className={STATUS_ERROR}>
                Correct the settings above to copy code.
              </p>
            ) : (
              <CodeTabs tabs={tabs} label="Code for these settings" wrap />
            )}
          </section>
          {slots.record}
        </div>
      </div>
    </div>
  );
}
