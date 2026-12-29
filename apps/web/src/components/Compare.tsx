"use client";

import { useTranslations } from "next-intl";
import { useId, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { cx } from "./ui";

/**
 * Two pictures of the same thing on top of each other, with a divider to drag.
 * The slider below does the same by keyboard and names the two sides.
 */
export function Compare({
  before,
  after,
  beforeLabel,
  afterLabel,
  label,
  start = 50,
  intro = false,
  className,
}: {
  /** Shown left of the divider. */
  readonly before: ReactNode;
  /** Shown right of the divider. It needs a ground of its own to cover `before`. */
  readonly after: ReactNode;
  readonly beforeLabel: ReactNode;
  readonly afterLabel: ReactNode;
  /** What the divider compares, for assistive technology. */
  readonly label: string;
  readonly start?: number;
  /** Start as the full drawing and move to `start` once. */
  readonly intro?: boolean;
  readonly className?: string;
}) {
  const t = useTranslations("catalog.compare");
  const id = useId();
  const [split, setSplit] = useState(start);

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const share = ((event.clientX - box.left) / box.width) * 100;
    setSplit(Math.round(Math.min(100, Math.max(0, share))));
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
      <div
        className={cx("compare", className)}
        data-intro={intro || undefined}
        style={{ "--split": `${split}%` } as CSSProperties}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          follow(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event);
        }}
      >
        <div className="compare-side">{before}</div>
        <div className="compare-side compare-after">{after}</div>
        <span className="compare-line" aria-hidden="true" />
      </div>
      <div className="container-page flex items-center gap-4 pt-3 text-small font-medium">
        <label htmlFor={id}>{beforeLabel}</label>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(event) => setSplit(Number(event.target.value))}
          aria-label={label}
          aria-valuetext={t("value", { percent: split })}
          className="h-control min-w-0 flex-1 accent-current"
        />
        <span>{afterLabel}</span>
      </div>
    </div>
  );
}
