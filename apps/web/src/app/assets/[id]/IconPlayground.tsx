"use client";

import { useLocale, useTranslations } from "next-intl";
import { Stage } from "./Stage";
import { ColorField } from "./ColorField";
import { SizeField, useSize } from "./SizeField";
import { WallSurface } from "../../../components/Wall";
import type { AssetSlots } from "./AssetDetail";
import { ExportPanel } from "./ExportPanel";
import { useId, useMemo, useState } from "react";
import { isHexColor, renderIcon } from "kbach-khmer";
import { CodeTabs, type CodeTab } from "../../../components/CodeTabs";
import { STATUS_ERROR, buttonClass } from "../../../components/ui";
import { DEFAULT_COLOR, inheritedMask } from "../../../lib/artwork";
import { setCatalogColor } from "../../../lib/catalog-color";
import { displayName, hasPackageExport, type IconEntry } from "../../../lib/catalog";
import {
  iconAccessibilitySnippet,
  iconJavascriptSnippet,
  iconReactSnippet,
  iconVueSnippet,
  textColorSvg,
  serverIconSnippet,
} from "../../../lib/snippets";
import { publicAssetUrl } from "../../../lib/api/public";
import { PackageCodeNote, ServerCodeNote } from "./ServerCodeNote";

import { ICON_SIZE_PRESETS } from "../../../lib/playground-link";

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
  const t = useTranslations("asset");
  const { name } = displayName(entry, useLocale());
  const ids = useId();
  const startColor =
    initialColor && isHexColor(initialColor) ? initialColor.toLowerCase() : DEFAULT_COLOR;
  const presets = useMemo(
    () => ICON_SIZE_PRESETS.filter((s) => s >= asset.size.min && s <= asset.size.max),
    [asset],
  );

  const chosenSize = useSize(asset.size, initialSize);
  const { size } = chosenSize;
  // Another size that fits the row joins it, or a change of the number would not show.
  const actualSizes = useMemo(
    () =>
      presets.includes(size) || size > Math.max(...presets)
        ? presets
        : [...presets, size].sort((a, b) => a - b),
    [presets, size],
  );
  // Field text is kept apart from the last valid color, so the preview stays
  // on screen while someone is part-way through typing.
  const [colorText, setColorText] = useState(startColor);
  const [color, setColor] = useState(startColor);

  const colorError = isHexColor(colorText) ? null : t("edit.colorError");
  const invalid = colorError !== null || !chosenSize.valid;
  const isDefault = colorText.toLowerCase() === DEFAULT_COLOR && chosenSize.isDefault;

  const render = useMemo(() => renderIcon(asset, { size, color }), [asset, size, color]);

  const imported = { ...entry, ...slots.packageExport };
  // Assets outside the package are loaded from the catalog server instead of imported.
  const tabs: CodeTab[] = [
    ...(hasPackageExport(imported)
      ? [
          {
            id: "js",
            label: "JavaScript",
            fileName: "main.js",
            code: iconJavascriptSnippet(imported, { size, color }),
          },
          {
            id: "vue",
            label: "Vue",
            fileName: "Icon.vue",
            code: iconVueSnippet(imported, { size, color }),
          },
          {
            id: "react",
            label: "React",
            fileName: "Icon.jsx",
            code: iconReactSnippet(imported, { size, color }),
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
      label: t("code.accessible"),
      fileName: "index.html",
      code: iconAccessibilitySnippet(entry, render.svg),
    },
    { id: "svg", label: "SVG", fileName: render.fileName, code: render.svg },
    {
      id: "text-color",
      label: t("code.textColor"),
      fileName: `${entry.id}.svg`,
      code: textColorSvg(render),
    },
  ];

  function onColorText(value: string) {
    setColorText(value);
    if (!isHexColor(value)) return;
    setColor(value.toLowerCase());
    // The catalog follows, so the next piece opens in this color too.
    setCatalogColor(value);
  }

  function reset() {
    onColorText(DEFAULT_COLOR);
    chosenSize.reset();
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
              <span className="text-small text-fg-muted">{t("actual.icon")}</span>
              <ul
                className="m-0 -ml-2 flex list-none flex-wrap items-end gap-2 p-0 sm:gap-4"
                aria-label={t("actual.iconArt", { name })}
              >
                {actualSizes.map((s) => {
                  return (
                    <li key={s}>
                      <button
                        type="button"
                        aria-pressed={s === size}
                        aria-label={t("actual.choose", { size: s })}
                        onClick={() => chosenSize.onText(String(s))}
                        className="grid h-20 min-w-14 cursor-pointer content-between justify-items-center rounded-control px-1 pt-2 pb-1 text-small text-fg-muted hover:bg-fill aria-pressed:text-fg aria-pressed:outline-2 aria-pressed:outline-current sm:min-w-16"
                      >
                        <span className="grid h-12 place-items-center">
                          <span
                            style={{
                              width: s,
                              height: s,
                              ...inheritedMask("once"),
                              backgroundColor: "var(--art-ink)",
                            }}
                          />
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
                {t("edit.title")}
              </h2>
              <button
                type="button"
                className={buttonClass("ghost", "standard", "-mr-2 px-2!")}
                onClick={reset}
                disabled={isDefault}
              >
                {t("edit.reset")}
              </button>
            </div>
            <ColorField
              color={color}
              text={colorText}
              error={colorError}
              original={asset.color.default}
              onText={onColorText}
            />
            <SizeField
              label={t("edit.iconSize")}
              help={t("edit.iconSizeHelp", asset.size)}
              presets={presets}
              bounds={asset.size}
              value={chosenSize}
            />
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
        </div>
      </div>

      <div>
        <div className="grid container-page gap-x-16 gap-y-12 py-12 lg:grid-cols-2 lg:py-16">
          <section
            className="grid min-w-0 content-start gap-4 print:hidden"
            id="code"
            aria-labelledby={`${ids}-code`}
          >
            <h2 id={`${ids}-code`}>{t("code.title")}</h2>
            {hasPackageExport(imported) ? <PackageCodeNote /> : <ServerCodeNote />}
            <p className="text-small text-fg-muted">{t("code.icon")}</p>
            {invalid ? (
              <p role="status" className={STATUS_ERROR}>
                {t("code.fix")}
              </p>
            ) : (
              <CodeTabs tabs={tabs} label={t("code.tabs")} wrap />
            )}
          </section>
          {slots.record}
        </div>
      </div>
      <WallSurface color={color}>{slots.more}</WallSurface>
    </div>
  );
}
