"use client";
import { Label, useLabel } from "../../../components/LanguagePreview";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useHydrated } from "../../../lib/useHydrated";
import { SELECT_QUIET, buttonClass, cx } from "../../../components/ui";
import { CopyButton } from "../../../components/CopyButton";
import { stageTheme } from "../../../lib/artwork";

const BACKGROUNDS = ["auto", "grid", "light", "dark"] as const;
type Background = (typeof BACKGROUNDS)[number];

/**
 * The artwork area: the drawing at display size, a row at actual size, and the
 * preview tools. It follows the page theme unless the artwork would disappear
 * against it, or the visitor picks a background. None of this affects exports.
 */
export function Stage({
  breadcrumb,
  children,
  actual,
  tools,
  color,
  size,
  invalid,
}: {
  readonly breadcrumb: ReactNode;
  /** The artwork at display size. Also shown in the expanded view. */
  readonly children: ReactNode;
  /** The artwork at actual size. */
  readonly actual: ReactNode;
  readonly tools?: ReactNode;
  readonly color: string;
  readonly size: number;
  readonly invalid: boolean;
}) {
  const label = useLabel();
  const [background, setBackground] = useState<Background>("auto");
  const [scale, setScale] = useState(1);
  const hydrated = useHydrated();
  // Keep catalog search terms out of shared links, but retain them for the breadcrumb.
  const href = hydrated
    ? location.origin + location.pathname + "?color=" + color.slice(1) + "&size=" + size
    : "";
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (invalid) return;
    const url = new URL(location.href);
    url.searchParams.set("color", color.slice(1));
    url.searchParams.set("size", String(size));
    if (url.href !== location.href) history.replaceState(null, "", url);
  }, [color, size, invalid]);
  const theme = background === "light" || background === "dark" ? background : stageTheme(color);
  const surface = cx("bg-canvas", background === "grid" && "canvas-grid");
  return (
    <section
      aria-label="Artwork"
      className={cx("art-theme art-stage", surface)}
      data-theme={theme}
      data-background={background}
    >
      <div className="pt-5">{breadcrumb}</div>
      <div className="art-stage-main">{children}</div>
      <div>{actual}</div>
      <div className="-ml-2 flex flex-wrap items-center pt-3 pb-4">
        {tools}
        <select
          aria-label="Preview background"
          className={SELECT_QUIET}
          value={background}
          onChange={(event) => {
            const next = BACKGROUNDS.find((option) => option === event.target.value);
            if (next) setBackground(next);
          }}
        >
          <option value="auto">{label("Background")}</option>
          <option value="grid">Checkerboard</option>
          <option value="light">White</option>
          <option value="dark">Black</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setScale(1);
            dialog.current?.showModal();
          }}
          className={buttonClass("ghost", "lg", "px-2! font-medium!")}
        >
          <Label id="Expand" />
        </button>
        <CopyButton
          disabled={!href || invalid}
          text={href}
          label="Link"
          size="lg"
          className="px-2! font-medium!"
        >
          {label("Copy link")}
        </CopyButton>
      </div>
      <dialog
        ref={dialog}
        aria-label="Expanded preview"
        className={cx("m-0 h-dvh max-h-dvh w-screen max-w-full text-fg", surface)}
      >
        <div className="flex h-full flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <label className="text-sm">
              Zoom{" "}
              <select
                className={SELECT_QUIET}
                value={scale}
                onChange={(event) => setScale(Number(event.target.value))}
              >
                {[1, 1.5, 2, 3].map((s) => (
                  <option key={s} value={s}>
                    {s * 100}%
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={buttonClass("secondary", "lg")}
              onClick={() => dialog.current?.close()}
            >
              <Label id="Close" />
            </button>
          </div>
          <div
            className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-center-safe overflow-auto"
            tabIndex={0}
            role="region"
            aria-label="Zoomed artwork"
          >
            <div style={{ zoom: scale }}>{children}</div>
          </div>
        </div>
      </dialog>
    </section>
  );
}
