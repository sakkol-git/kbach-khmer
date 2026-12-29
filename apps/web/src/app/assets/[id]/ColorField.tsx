"use client";

import { useId } from "react";
import { ColorPresets } from "../../../components/ColorPresets";
import { Label } from "../../../components/LanguagePreview";
import {
  COLOR_INPUT,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT_MONO,
  STATUS_ERROR,
  cx,
} from "../../../components/ui";

/** Color presets, a picker and a hex field for the same value. */
export function ColorField({
  color,
  text,
  error,
  help,
  onText,
}: {
  /** Last valid color. */
  readonly color: string;
  /** What is in the field, which may be part-way through typing. */
  readonly text: string;
  readonly error: string | null;
  readonly help: string;
  readonly onText: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-2.5">
      <label className={FIELD_LABEL} htmlFor={id}>
        <Label id="Color" />
      </label>
      <ColorPresets color={color} onPick={onText} />
      <div className="flex items-center gap-2">
        <input
          type="color"
          className={cx(COLOR_INPUT, "size-11!")}
          value={color}
          onChange={(event) => onText(event.target.value)}
          aria-label="Color picker"
        />
        <input
          id={id}
          className={cx(INPUT_MONO, "min-h-11!")}
          value={text}
          onChange={(event) => onText(event.target.value.trim())}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-msg`}
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
        />
      </div>
      <span id={`${id}-msg`} className={error ? STATUS_ERROR : FIELD_HELP}>
        {error ?? help}
      </span>
    </div>
  );
}
