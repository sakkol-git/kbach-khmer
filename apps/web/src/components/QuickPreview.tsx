"use client";
import { useTranslations } from "next-intl";
import { Link } from "./Link";
import { useId, useRef, useState } from "react";
import { DEFAULT_COLOR, inkFill } from "../lib/artwork";
import { langOf } from "../lib/claims";
import { saveBlob } from "../lib/export";
import { assetHref } from "../lib/playground-link";
import { CopyButton } from "./CopyButton";
import { STATUS_ERROR, buttonClass } from "./ui";
import { useWallColor } from "./Wall";

/** A closer look at one piece of a wall, in its color. Its drawing loads when it is first opened. */
export function QuickPreview({
  id,
  name,
  file,
  isIcon,
  status,
  reuseTerms,
  search,
}: {
  readonly id: string;
  readonly name: string;
  /** Address of the SVG to show and copy. */
  readonly file: string;
  readonly isIcon: boolean;
  /** What the piece is and whether it was reviewed. */
  readonly status: string;
  readonly reuseTerms: string | null;
  /** The catalog's search terms, for the link to the piece's own page. */
  readonly search: string;
}) {
  const t = useTranslations("catalog.preview");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);
  const color = useWallColor();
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
  // The file is drawn in the default color.
  const colored = svg.replaceAll(DEFAULT_COLOR, color);
  return (
    <>
      <button
        type="button"
        className="relative grid size-control flex-none cursor-pointer place-items-center rounded-control border border-border bg-bg text-fg transition-colors duration-(--duration-press) hover:border-border-control max-sm:in-[.icon-tile]:hidden"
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
        className="m-auto w-[92vw] max-w-sm rounded-panel border border-border bg-bg p-5 text-fg shadow-float"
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
          {/* Lower in a low window, such as a phone held sideways, to keep the buttons in view. */}
          <div
            role="img"
            aria-label={name}
            className="grid h-[clamp(4.5rem,100dvh-17.5rem,12rem)] grid-rows-[minmax(0,1fr)] place-items-center canvas-grid"
          >
            {svg && (
              <div
                style={{
                  width: isIcon ? 120 : "100%",
                  height: "min(120px, 100% - 1rem)",
                  ...inkFill({
                    backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "center",
                    backgroundSize: "contain",
                  }),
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
              href={assetHref(id, search, color === DEFAULT_COLOR ? null : color)}
              onClick={() => dialog.current?.close()}
            >
              {t("customize")}
            </Link>
            <button
              type="button"
              className={buttonClass("secondary")}
              disabled={!svg}
              onClick={() => saveBlob(new Blob([colored], { type: "image/svg+xml" }), `${id}.svg`)}
            >
              {t("downloadSvg")}
            </button>
            <CopyButton
              text={colored}
              disabled={!svg}
              label="SVG"
              variant="secondary"
              size="standard"
            >
              {t("copySvg")}
            </CopyButton>
          </div>
        </div>
      </dialog>
    </>
  );
}
