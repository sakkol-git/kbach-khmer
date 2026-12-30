"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { FIELD_HELP, FIELD_LABEL, INPUT_MONO, STATUS_ERROR, cx } from "../../../components/ui";
import { exportPixels } from "../../../lib/export";

interface SizeBounds {
  readonly default: number;
  readonly min: number;
  readonly max: number;
}

/**
 * A size in whole pixels and the text in its field. The two are kept apart, so
 * the preview stays on screen while someone is part-way through typing.
 */
export function useSize(bounds: SizeBounds, initial: number | undefined) {
  const [size, setSize] = useState(initial ?? bounds.default);
  const [text, setText] = useState(String(size));
  const allowed = (value: number) => value >= bounds.min && value <= bounds.max;

  function onText(value: string) {
    setText(value);
    const pixels = exportPixels(value);
    if (allowed(pixels)) setSize(pixels);
  }

  return {
    /** Last valid size. */
    size,
    text,
    onText,
    valid: allowed(exportPixels(text)),
    isDefault: text === String(bounds.default),
    reset: () => onText(String(bounds.default)),
  };
}

/** Common sizes as buttons, and a field for any other size the piece allows. */
export function SizeField({
  label,
  help,
  presets,
  bounds: { min, max },
  value: { size, text, valid, onText },
}: {
  readonly label: string;
  readonly help: string;
  readonly presets: readonly number[];
  readonly bounds: SizeBounds;
  readonly value: ReturnType<typeof useSize>;
}) {
  const t = useTranslations("asset.edit");
  const id = useId();
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex items-center justify-between gap-3">
        <label id={`${id}-label`} className={FIELD_LABEL} htmlFor={id}>
          {label}
        </label>
        <input
          id={id}
          className={cx(INPUT_MONO, "w-24! flex-none")}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={text}
          onChange={(event) => onText(event.target.value)}
          aria-invalid={valid ? undefined : true}
          aria-describedby={`${id}-msg`}
        />
      </div>
      <div className="grid grid-cols-4 gap-2" role="group" aria-labelledby={`${id}-label`}>
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            className="choice"
            aria-pressed={preset === size}
            onClick={() => onText(String(preset))}
          >
            {preset} px
          </button>
        ))}
      </div>
      <span id={`${id}-msg`} className={valid ? FIELD_HELP : STATUS_ERROR}>
        {valid ? help : t("sizeError", { min, max })}
      </span>
    </div>
  );
}
