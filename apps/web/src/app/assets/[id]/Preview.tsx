"use client";
import { Label, useLabel } from "../../../components/LanguagePreview";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useHydrated } from "../../../lib/useHydrated";
import { buttonClass } from "../../../components/ui";
import { CopyButton } from "../../../components/CopyButton";

export function Preview({
  children,
  color,
  size,
  invalid,
}: {
  readonly children: ReactNode;
  readonly color: string;
  readonly size: number;
  readonly invalid: boolean;
}) {
  const label = useLabel();
  const [background, setBackground] = useState("auto");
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
  const tools = (
    <div className="flex flex-wrap items-center justify-between gap-1">
      <select
        aria-label="Preview background"
        className="min-h-9 cursor-pointer rounded-md border border-border bg-bg px-2 text-sm"
        value={background}
        onChange={(e) => setBackground(e.target.value)}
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
        className={buttonClass("ghost", "sm", "px-2!")}
      >
        <Label id="Expand" /> ↗
      </button>
      <CopyButton disabled={!href || invalid} text={href} label="Link" variant="secondary">
        {label("Copy link")}
      </CopyButton>
    </div>
  );
  return (
    <div className="preview grid min-w-0 gap-2" data-background={background}>
      {children}
      {tools}
      <dialog
        ref={dialog}
        aria-label="Expanded preview"
        className="m-auto h-dvh max-h-dvh w-screen max-w-full bg-bg p-4 text-fg"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label>
            Zoom{" "}
            <select
              className="min-h-10 bg-bg px-2"
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
            >
              {[1, 1.5, 2, 3].map((s) => (
                <option key={s} value={s}>
                  {s * 100}%
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={buttonClass()} onClick={() => dialog.current?.close()}>
            <Label id="Close" />
          </button>
        </div>
        <div
          className="mt-4 grid h-[80dvh] grid-cols-[minmax(0,1fr)] content-center-safe overflow-auto"
          tabIndex={0}
          role="region"
          aria-label="Zoomed artwork"
        >
          <div style={{ zoom: scale }}>{children}</div>
        </div>
      </dialog>
    </div>
  );
}
