"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { langOf } from "../lib/claims";
import { CopyButton } from "./CopyButton";
import { STATUS_ERROR, buttonClass } from "./ui";

/** A closer look at one piece of a wall. Its drawing loads when it is first opened. */
export function QuickPreview({
  name,
  file,
  isIcon,
  status,
  reuseTerms,
  href,
}: {
  readonly name: string;
  /** Address of the SVG to show and copy. */
  readonly file: string;
  readonly isIcon: boolean;
  /** What the piece is and whether it was reviewed. */
  readonly status: string;
  readonly reuseTerms: string | null;
  /** The piece's own page. */
  readonly href: string;
}) {
  const t = useTranslations("catalog.preview");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);
  async function preview() {
    dialog.current?.showModal();
    if (svg) return;
    setFailed(false);
    try {
      const response = await fetch(file);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setSvg(await response.text());
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <button
        type="button"
        className="relative grid size-control flex-none cursor-pointer place-items-center rounded-control border border-border bg-bg text-fg transition-colors duration-(--duration-press) hover:border-border-control"
        onClick={preview}
        aria-label={t("open", { name })}
        title={t("title")}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          aria-hidden="true"
        >
          <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
          <circle cx="12" cy="12" r="3.4" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        className="m-auto w-[92vw] max-w-sm rounded-panel bg-bg p-5 text-fg shadow-float"
        onClick={(e) => {
          if (e.target === dialog.current) e.currentTarget.close();
        }}
      >
        <div className="grid gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-subheading" id={title} lang={langOf(name) ?? "en"}>
              {name}
            </h2>
            <button
              type="button"
              className={buttonClass("ghost")}
              onClick={() => dialog.current?.close()}
            >
              {t("close")}
            </button>
          </div>
          <div role="img" aria-label={name} className="grid h-48 place-items-center canvas-grid">
            {svg && (
              <div
                className="bg-contain bg-center bg-no-repeat"
                style={{
                  width: isIcon ? 120 : "100%",
                  height: 120,
                  backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
                }}
              />
            )}
            {failed && (
              <p role="status" className={STATUS_ERROR}>
                {t("failed")}
              </p>
            )}
          </div>
          <p className="text-small text-fg-muted">{status}</p>
          <p className="text-small [overflow-wrap:anywhere]">
            {reuseTerms
              ? t.rich("terms", {
                  terms: () => <span lang={langOf(reuseTerms) ?? "en"}>{reuseTerms}</span>,
                })
              : t("noTerms")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              className={buttonClass("primary")}
              href={href}
              onClick={() => dialog.current?.close()}
            >
              {t("customize")}
            </Link>
            <CopyButton text={svg} disabled={!svg} label="SVG" variant="secondary" size="standard">
              {t("copySvg")}
            </CopyButton>
          </div>
        </div>
      </dialog>
    </>
  );
}
