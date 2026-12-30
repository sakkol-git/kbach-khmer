"use client";

import { useTranslations } from "next-intl";
import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { cx } from "./ui";

/**
 * Two pictures of the same thing on top of each other, with a divider to drag.
 * A slider does the same by keyboard. It shows below the pictures, unless
 * `controls` take its place: then the divider's handle has arrows instead.
 */
export function Compare({
  before,
  after,
  beforeLabel,
  afterLabel,
  label,
  start = 50,
  intro = false,
  controls,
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
  /** Shown instead of the slider, which still takes keyboard focus: it shows on the handle. */
  readonly controls?: ReactNode;
  readonly className?: string;
}) {
  const t = useTranslations("catalog.compare");
  const id = useId();
  const [split, setSplit] = useState(start);
  /** Where a finger came down, until it moves sideways. Before that it may only scroll the page. */
  const touched = useRef<{ readonly x: number; readonly y: number } | null>(null);

  function follow(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const share = ((event.clientX - box.left) / box.width) * 100;
    setSplit(Math.round(Math.min(100, Math.max(0, share))));
  }

  const slider = (
    <input
      id={id}
      type="range"
      min={0}
      max={100}
      value={split}
      onChange={(event) => setSplit(Number(event.target.value))}
      aria-label={label}
      aria-valuetext={t("value", { percent: split })}
      className={controls ? "compare-slider" : "h-control min-w-0 flex-1 accent-current"}
    />
  );

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">
      <div
        className={cx("compare", className)}
        data-intro={intro || undefined}
        style={{ "--split": `${split}%` } as CSSProperties}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          touched.current =
            event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : null;
          if (!touched.current) follow(event);
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const from = touched.current;
          if (from && Math.abs(event.clientX - from.x) <= Math.abs(event.clientY - from.y)) return;
          touched.current = null;
          follow(event);
        }}
        onPointerUp={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event);
        }}
      >
        <div className="compare-side">{before}</div>
        <div className="compare-side compare-after">{after}</div>
        {controls && slider}
        <span className="compare-line" aria-hidden="true">
          {controls && (
            <svg className="compare-handle" viewBox="0 0 40 40" fill="none" strokeWidth="2">
              <path d="m15 14-6 6 6 6M25 14l6 6-6 6" stroke="currentColor" />
            </svg>
          )}
        </span>
      </div>
      {controls ? (
        <div className="grid container-page grid-cols-2 items-center gap-4 pt-3 text-small font-medium sm:grid-cols-[1fr_auto_1fr]">
          <span>{beforeLabel}</span>
          <div className="max-sm:order-last max-sm:col-span-2">{controls}</div>
          <span className="text-right">{afterLabel}</span>
        </div>
      ) : (
        <div className="flex container-page items-center gap-4 pt-3 text-small font-medium">
          <label htmlFor={id}>{beforeLabel}</label>
          {slider}
          <span>{afterLabel}</span>
        </div>
      )}
    </div>
  );
}
