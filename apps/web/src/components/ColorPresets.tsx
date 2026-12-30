import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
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

const isPreset = (color: string) => PRESETS.some(([, value]) => value === color);

/** A dot shows a color as the artwork does: lighter in the dark theme, unless `exact`. */
const dotStyle = (color: string, exact: boolean) =>
  ({ "--dot": exact ? color : shownInk(color) }) as CSSProperties;

/** The preset colors as dots, the one way to pick a color on every page. */
export function ColorDots({
  color,
  onPick,
  large = false,
  exact = false,
  className,
  children,
}: {
  readonly color: string;
  readonly onPick: (color: string) => void;
  /** For a page's main controls. Small ones fit a sidebar. */
  readonly large?: boolean;
  readonly exact?: boolean;
  readonly className?: string;
  /** More dots at the end of the row. */
  readonly children?: ReactNode;
}) {
  const t = useTranslations("catalog.colors");
  return (
    <div
      className={cx("color-dots", large && "color-dots-large", className)}
      role="group"
      aria-label={t("label")}
    >
      {PRESETS.map(([name, value]) => (
        <button
          key={value}
          type="button"
          className="color-dot"
          style={dotStyle(value, exact)}
          aria-label={`${t(name)} ${value}`}
          title={t(name)}
          aria-pressed={value === color}
          onClick={() => onPick(value)}
        />
      ))}
      {children}
    </div>
  );
}

/** A dot that opens the browser's color picker. It stays empty until such a color is in use. */
export function OwnColorDot({
  color,
  onPick,
  label,
  named = false,
  taken = false,
  exact = false,
}: {
  readonly color: string;
  readonly onPick: (color: string) => void;
  readonly label: string;
  /** Show the label beside the dot. */
  readonly named?: boolean;
  /** Another button already stands for this color. */
  readonly taken?: boolean;
  readonly exact?: boolean;
}) {
  return (
    <label
      className={cx("color-own", named && "color-named")}
      data-own={(!isPreset(color) && !taken) || undefined}
      title={named ? undefined : label}
    >
      <span className="color-dot block" style={dotStyle(color, exact)}>
        <input
          type="color"
          value={color}
          aria-label={named ? undefined : label}
          onChange={(event) => onPick(event.target.value)}
        />
      </span>
      {named && label}
    </label>
  );
}

/** The color a piece was drawn in, unless a preset above it is the same. */
export function OriginalColor({
  color,
  original,
  onPick,
}: {
  readonly color: string;
  readonly original: string;
  readonly onPick: (color: string) => void;
}) {
  const t = useTranslations("asset.edit");
  if (isPreset(original)) return null;
  return (
    <button
      type="button"
      className="color-named"
      aria-pressed={color === original}
      onClick={() => onPick(original)}
    >
      <span className="color-dot" style={dotStyle(original, false)} />
      {t("colorDefault", { color: original })}
    </button>
  );
}
