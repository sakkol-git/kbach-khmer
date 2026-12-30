"use client";

import { useTranslations } from "next-intl";
import { useId, useState, type CSSProperties } from "react";
import { renderLoader } from "kbach-khmer";
import { CANVAS, cx } from "../../../components/ui";
import { shownInk } from "../../../lib/artwork";
import type { LoaderSample } from "../../../lib/live-example";

const SIZE = { square: 96, wide: 320 };

/** Loaders that show one amount, set with a slider. */
export function ProgressDemo({ samples }: { readonly samples: readonly LoaderSample[] }) {
  const t = useTranslations("docsNav.loaders");
  const id = useId();
  const [value, setValue] = useState(40);
  return (
    <div className="grid grid-cols-1 gap-4">
      <div
        className={cx(
          CANVAS,
          "flex flex-wrap items-center justify-center gap-8 px-4 py-6 [&_svg]:h-auto [&_svg]:max-w-full",
        )}
      >
        {samples.map(({ exportName, asset }) => {
          const wide = asset.area.width > asset.area.height * 2;
          const { svg } = renderLoader(asset, { size: wide ? SIZE.wide : SIZE.square, value });
          return (
            <span
              key={exportName}
              className="[&_path]:fill-(--loader-color)"
              style={{ "--loader-color": shownInk(asset.color.default) } as CSSProperties}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          );
        })}
      </div>
      <div className="flex min-h-control items-center gap-4 text-small">
        <label htmlFor={id} className="font-medium">
          {t("value")}
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={value}
          className="h-control min-w-0 flex-1 accent-action"
          onChange={(event) => setValue(Number(event.target.value))}
        />
        <output htmlFor={id} className="w-12 text-right tabular-nums">
          {value}%
        </output>
      </div>
    </div>
  );
}
