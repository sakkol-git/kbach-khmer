import { DEFAULT_COLOR } from "../lib/artwork";
import { cx } from "./ui";

/** Starting points for trying a color. Plain names: they carry no cultural meaning. */
const PRESETS = [
  ["Brown", "#8b5e34"],
  ["Red", "#a3312a"],
  ["Gold", "#b7862b"],
  ["Blue", "#2f4b7c"],
  ["Green", DEFAULT_COLOR],
  ["Black", "#262626"],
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
  return (
    <div
      className={cx("grid grid-cols-6 gap-2", className)}
      role="group"
      aria-label="Color presets"
    >
      {PRESETS.map(([name, value]) => (
        <button
          key={value}
          type="button"
          className="color-preset"
          style={{ backgroundColor: value }}
          aria-label={`${name} ${value}`}
          title={name}
          aria-pressed={value === color}
          onClick={() => onPick(value)}
        />
      ))}
    </div>
  );
}
