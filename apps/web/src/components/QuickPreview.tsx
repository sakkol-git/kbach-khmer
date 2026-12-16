"use client";
import { Label } from "./LanguagePreview";
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { exportBorderSvg, renderIcon } from "kbach-khmer";
import type { CatalogEntry } from "../lib/catalog";
import { CopyButton } from "./CopyButton";
import { buttonClass } from "./ui";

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
    setSvg(
      entry.kind === "icon"
        ? renderIcon(entry.asset).svg
        : exportBorderSvg(entry.asset, { width: 600 }).svg,
    );
    dialog.current?.showModal();
  }
  return (
    <>
      <button
        type="button"
        className="absolute top-2 right-2 grid size-9 cursor-pointer place-items-center rounded-full border border-border bg-bg text-fg hover:text-accent-text"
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
        className="m-auto w-[min(92vw,36rem)] rounded-xl bg-bg p-5 text-fg shadow-lg"
        onClick={(e) => {
          if (e.target === dialog.current) e.currentTarget.close();
        }}
      >
        <div className="grid gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl" id={title}>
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
            className="grid h-48 place-items-center rounded-lg canvas-grid"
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
          <p className="text-sm text-fg-muted">
            {entry.isDevelopmentFixture ? "Geometric sample" : "Published artwork"} ·{" "}
            {entry.asset.review.status === "approved"
              ? "Culturally verified"
              : "No cultural review"}
          </p>
          <p className="text-sm [overflow-wrap:anywhere]">
            Reuse terms — {entry.reuseTerms || "Undecided. No reuse rights granted."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              className={buttonClass("primary")}
              href={`/assets/${entry.id}${search}`}
              onClick={() => dialog.current?.close()}
            >
              <Label id="Customize" />
            </Link>
            <CopyButton text={svg} label="SVG" variant="secondary" size="md">
              Copy SVG
            </CopyButton>
          </div>
        </div>
      </dialog>
    </>
  );
}
