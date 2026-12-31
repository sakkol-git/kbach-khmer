"use client";

import { useTranslations } from "next-intl";
import { useState, type CSSProperties } from "react";
import { ColorDots } from "../../../components/ColorPresets";
import { CopyButton } from "../../../components/CopyButton";
import { CANVAS, buttonClass, cx } from "../../../components/ui";
import { DEFAULT_COLOR, inkTheme, shownInk } from "../../../lib/artwork";
import { saveBlob } from "../../../lib/export";

export interface GalleryLoader {
  readonly id: string;
  readonly name: string;
  /** Code that draws it in `DEFAULT_COLOR`. */
  readonly code: string;
  /** Markup the package made on the server, in `DEFAULT_COLOR`. */
  readonly svg: string;
  readonly wide: boolean;
  readonly progress: boolean;
}

/** Every loader, moving. The colors and the pause are plain CSS on the package's own SVG. */
export function LoaderGallery({ loaders }: { readonly loaders: readonly GalleryLoader[] }) {
  const t = useTranslations("docsNav.loaders");
  const [color, setColor] = useState<string>(DEFAULT_COLOR);
  const [paused, setPaused] = useState(false);
  const inColor = (text: string) => text.replaceAll(DEFAULT_COLOR, color);
  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ColorDots color={color} onPick={setColor} large />
        <button
          type="button"
          className={buttonClass("secondary", "compact")}
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
        >
          {t("pause")}
        </button>
      </div>
      <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-6 p-0 max-[15rem]:grid-cols-1 sm:grid-cols-3">
        {loaders.map(({ id, name, code, svg, wide, progress }) => (
          <li
            key={id}
            className={cx(
              "grid min-w-0 grid-cols-1 content-start gap-2 text-small",
              wide && "col-span-full",
            )}
          >
            <span
              data-theme={inkTheme(color)}
              role="img"
              aria-label={t("picture", { name })}
              className={cx(
                CANVAS,
                "art-theme grid h-36 place-items-center p-4 [&_path]:fill-(--loader-color) [&_svg]:h-auto [&_svg]:max-h-full [&_svg]:max-w-full",
                paused && "[&_g]:[animation-play-state:paused]!",
              )}
              style={{ "--loader-color": shownInk(color) } as CSSProperties}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
            <span lang="en" className="font-medium">
              {name}
            </span>
            <span className="text-fg-muted">{progress ? t("showsProgress") : t("endless")}</span>
            <span className="-ml-3 flex flex-wrap">
              <CopyButton text={inColor(code)} label={t("codeOf", { name })}>
                {t("copy")}
              </CopyButton>
              <a
                className={buttonClass("ghost", "compact")}
                href={`/docs/loaders/${id}.svg`}
                download
                onClick={(event) => {
                  // The file on the server has the first color only.
                  event.preventDefault();
                  saveBlob(new Blob([inColor(svg)], { type: "image/svg+xml" }), `${id}.svg`);
                }}
                aria-label={t("downloadOf", { name })}
              >
                {t("download")}
              </a>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
