"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { isHexColor } from "kbach-khmer";
import { stillLoader } from "../../lib/loader-art";
import { loaderOf, type LoaderArtwork } from "../../lib/workflow/movement";
import { LoaderArt } from "../LoaderArt";
import { CANVAS, FIELD_HELP, buttonClass, cx } from "../ui";

/** The heights a loader is checked at, in CSS pixels. */
const HEIGHTS = [24, 48, 80] as const;

export function LoaderSizes({
  artwork,
  color,
  label,
}: {
  readonly artwork: LoaderArtwork;
  readonly color: string;
  readonly label: string;
}) {
  const t = useTranslations("workflow.artwork");
  const asset = useMemo(() => loaderOf(artwork, color), [artwork, color]);
  const { width, height } = asset.area;
  return (
    <ul
      className="m-0 flex max-w-full list-none flex-wrap items-end gap-6 p-0"
      aria-label={t("actualIcon", { name: label })}
    >
      {HEIGHTS.map((size) => (
        <li key={size} className="grid min-w-0 gap-1">
          <div
            className="max-w-full"
            style={{ width: (size * width) / height, aspectRatio: `${width} / ${height}` }}
          >
            <LoaderArt asset={asset} color={asset.color.default} label={t("pixels", { size })} />
          </div>
          <span className="font-mono text-caption text-fg-muted" aria-hidden="true">
            {size}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A loader as it will be used: moving, standing still as people see it who
 * asked for less motion, part way through its progress, and at actual size.
 */
export function LoaderSpecimen({
  artwork,
  color,
  label,
}: {
  readonly artwork: LoaderArtwork;
  readonly color: string;
  readonly label: string;
}) {
  const t = useTranslations("workflow.artwork");
  const [paused, setPaused] = useState(false);
  const ink = isHexColor(color) ? color : "#000000";
  const asset = useMemo(() => loaderOf(artwork, color), [artwork, color]);
  const { width, height } = asset.area;
  const { parts, duration } = artwork.movement;
  const steps = parts.filter(({ step }) => step).length;
  return (
    <div className={cx(CANVAS, "grid min-w-0 gap-5 p-4 sm:p-6")} data-paused={paused || undefined}>
      <figure className="m-0 grid min-w-0 gap-2">
        <figcaption className="flex flex-wrap items-center justify-between gap-2 text-caption font-medium text-fg-muted">
          {t("moving")}
          <button
            type="button"
            className={buttonClass("ghost", "compact")}
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
          >
            {t("pause")}
          </button>
        </figcaption>
        <LoaderArt
          asset={asset}
          color={ink}
          label={t("movingLabel", { name: label })}
          className="h-36 w-full bg-surface-raised p-3"
        />
      </figure>
      <div className="grid gap-5 sm:grid-cols-2">
        <figure className="m-0 grid min-w-0 gap-2">
          <figcaption className="text-caption font-medium text-fg-muted">{t("resting")}</figcaption>
          <span
            role="img"
            aria-label={t("restingLabel", { name: label })}
            className="loader-art h-20 bg-surface-raised p-2"
            dangerouslySetInnerHTML={{ __html: stillLoader(asset, { color: ink }) }}
          />
        </figure>
        {steps > 0 ? (
          <figure className="m-0 grid min-w-0 gap-2">
            <figcaption className="text-caption font-medium text-fg-muted">
              {t("progress", { steps })}
            </figcaption>
            <LoaderArt
              asset={asset}
              color={ink}
              value={50}
              label={t("progressLabel", { name: label })}
              className="h-20 bg-surface-raised p-2"
            />
          </figure>
        ) : null}
      </div>
      <div className="grid gap-2">
        <span className="text-caption font-medium text-fg-muted">{t("actualHeights")}</span>
        <LoaderSizes artwork={artwork} color={color} label={label} />
        <span className={FIELD_HELP}>
          {t("area", { width, height })}.{" "}
          {t("cycle", { parts: parts.length, seconds: duration.default / 1000 })}
        </span>
      </div>
    </div>
  );
}
