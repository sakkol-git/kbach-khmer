"use client";
import { Label } from "./LanguagePreview";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import {
  KbachKhmerError,
  exportBorderSvg,
  renderIcon,
  type HorizontalBorderAsset,
} from "kbach-khmer";
import {
  isCulturallyReviewed,
  isPackageStudy,
  REVIEWED_TEXT,
  type CatalogEntry,
} from "../lib/catalog";
import { CopyButton } from "./CopyButton";
import { buttonClass } from "./ui";

/** A 600 px strip, or one repeat when the motif is too detailed for that. */
function previewStrip(asset: HorizontalBorderAsset): string {
  try {
    return exportBorderSvg(asset, { width: 600 }).svg;
  } catch (error) {
    if (!(error instanceof KbachKhmerError && error.code === "EXPORT_TOO_LARGE")) throw error;
    return exportBorderSvg(asset, { width: Math.ceil(asset.motifSize.default) }).svg;
  }
}

export function QuickPreview({
  entry,
  search,
}: {
  readonly entry: CatalogEntry;
  readonly search: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [svg, setSvg] = useState("");
  function preview() {
    setSvg(entry.kind === "icon" ? renderIcon(entry.asset).svg : previewStrip(entry.asset));
    dialog.current?.showModal();
  }
  return (
    <>
      <button
        type="button"
        className="relative grid size-control flex-none cursor-pointer place-items-center rounded-control border border-border bg-bg text-fg transition-colors duration-(--duration-press) hover:border-border-control"
        onClick={preview}
        aria-label={`Preview ${entry.nameEn}`}
        title="Quick preview"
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
            <h2 className="text-subheading" id={title}>
              {entry.nameEn}
            </h2>
            <button
              type="button"
              className={buttonClass("ghost")}
              onClick={() => dialog.current?.close()}
            >
              <Label id="Close" />
            </button>
          </div>
          <div
            role="img"
            aria-label={entry.nameEn}
            className="grid h-48 place-items-center canvas-grid"
          >
            {svg && (
              <div
                className="bg-contain bg-center bg-no-repeat"
                style={{
                  width: entry.kind === "icon" ? 120 : "100%",
                  height: 120,
                  backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
                }}
              />
            )}
          </div>
          <p className="text-small text-fg-muted">
            {entry.isDevelopmentFixture
              ? "Geometric sample"
              : isPackageStudy(entry)
                ? "AI-drawn study"
                : "Published artwork"}{" "}
            · {isCulturallyReviewed(entry) ? REVIEWED_TEXT : "No cultural review"}
          </p>
          <p className="text-small [overflow-wrap:anywhere]">
            Reuse terms: {entry.reuseTerms || "Undecided. No reuse rights granted."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              className={buttonClass("primary")}
              href={`/assets/${entry.id}${search}`}
              onClick={() => dialog.current?.close()}
            >
              <Label id="Customize" />
            </Link>
            <CopyButton text={svg} label="SVG" variant="secondary" size="standard">
              Copy SVG
            </CopyButton>
          </div>
        </div>
      </dialog>
    </>
  );
}
