import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { DEFAULT_COLOR, shownInk } from "../lib/artwork";
import { cx } from "./ui";

/** Starting points for trying a color. Plain names: they carry no cultural meaning. */
const PRESETS = [
  ["brown", "#8b5e34"],
  ["red", "#a3312a"],
  ["gold", "#b7862b"],
  ["blue", "#2f4b7c"],
  ["green", DEFAULT_COLOR],
  ["black", "#262626"],
] as const;

/** A row of preset colors for the artwork. */
export function ColorPresets({
  color,
  onPick,
  className,
}: {
  readonly color: string;
  readonly onPick: (color: string) => void;
  readonly className?: string;
}) {
  const t = useTranslations("catalog.colors");
  return (
    <div className={cx("grid grid-cols-6 gap-2", className)} role="group" aria-label={t("label")}>
      {PRESETS.map(([name, value]) => (
        <button
          key={value}
          type="button"
          className="color-preset"
          style={{ backgroundColor: value }}
          aria-label={`${t(name)} ${value}`}
          title={t(name)}
          aria-pressed={value === color}
          onClick={() => onPick(value)}
        />
      ))}
    </div>
  );
}

/** The same colors as small dots, as the pieces show them, with a color of one's own at the end. */
export function ColorDots({
  color,
  onPick,
  custom,
}: {
  readonly color: string;
  readonly onPick: (color: string) => void;
  /** What the visitor's own color is called. */
  readonly custom: string;
}) {
  const t = useTranslations("catalog.colors");
  const own = !PRESETS.some(([, value]) => value === color);
  return (
    <>
      <div className="color-dots" role="group" aria-label={t("label")}>
        {PRESETS.map(([name, value]) => (
          <button
            key={value}
            type="button"
            className="color-dot"
            style={{ "--dot": shownInk(value) } as CSSProperties}
            aria-label={`${t(name)} ${value}`}
            title={t(name)}
            aria-pressed={value === color}
            onClick={() => onPick(value)}
          />
        ))}
      </div>
      <label className="color-own" data-own={own || undefined}>
        <span className="color-dot" style={{ "--dot": shownInk(color) } as CSSProperties}>
          <input type="color" value={color} onChange={(event) => onPick(event.target.value)} />
        </span>
        {custom}
      </label>
    </>
  );
}
