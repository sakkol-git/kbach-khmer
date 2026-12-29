"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { ColorPresets } from "../../../components/ColorPresets";

import {
  COLOR_INPUT,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT_MONO,
  STATUS_ERROR,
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
  const t = useTranslations("asset.edit");
  const id = useId();
  return (
    <div className="grid min-w-0 gap-2">
      <label className={FIELD_LABEL} htmlFor={id}>
        {t("color")}
      </label>
      <ColorPresets color={color} onPick={onText} />
      <div className="flex items-center gap-2">
        <input
          type="color"
          className={COLOR_INPUT}
          value={color}
          onChange={(event) => onText(event.target.value)}
          aria-label={t("picker")}
        />
        <input
          id={id}
          className={INPUT_MONO}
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
