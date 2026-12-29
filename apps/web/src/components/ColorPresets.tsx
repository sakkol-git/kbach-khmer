import { useTranslations } from "next-intl";
import { DEFAULT_COLOR } from "../lib/artwork";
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
