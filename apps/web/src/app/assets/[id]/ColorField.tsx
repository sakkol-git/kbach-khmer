"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { isHexColor } from "kbach-khmer";
import { ColorDots, OriginalColor, OwnColorDot } from "../../../components/ColorPresets";
import { cssColorToHex } from "../../../lib/css-color";
import { completeHex } from "../../../lib/playground-link";
import { FIELD_LABEL, INPUT_MONO, STATUS_ERROR } from "../../../components/ui";

/** The field's text as a hex color, where it is one already or can be turned into one. */
function hexFrom(text: string, complete: boolean): string {
  const value = completeHex(text, complete);
  // A closing bracket ends a color such as rgb(139 94 52), also while typing.
  const ended = complete || value.endsWith(")");
  return (ended && !isHexColor(value) && cssColorToHex(value)) || value;
}

/** Color presets, a picker and a hex field for the same value. */
export function ColorField({
  color,
  text,
  error,
  original,
  onText,
}: {
  /** Last valid color. */
  readonly color: string;
  /** What is in the field, which may be part-way through typing. */
  readonly text: string;
  readonly error: string | null;
  /** The color the piece was drawn in. */
  readonly original: string;
  readonly onText: (value: string) => void;
}) {
  const t = useTranslations("asset.edit");
  const id = useId();
  const drawnIn = original.toLowerCase();
  return (
    <div className="grid min-w-0 gap-2">
      <label className={FIELD_LABEL} htmlFor={id}>
        {t("color")}
      </label>
      <ColorDots color={color} onPick={onText} large>
        <OwnColorDot color={color} onPick={onText} label={t("picker")} taken={color === drawnIn} />
      </ColorDots>
      <OriginalColor color={color} original={drawnIn} onPick={onText} />
      <input
        id={id}
        className={INPUT_MONO}
        value={text}
        onChange={(event) => {
          const { inputType } = event.nativeEvent as InputEvent;
          onText(hexFrom(event.target.value, inputType === "insertFromPaste"));
        }}
        onBlur={() => onText(hexFrom(text, true))}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-msg` : undefined}
        spellCheck={false}
        autoComplete="off"
      />
      {error && (
        <span id={`${id}-msg`} role="status" className={STATUS_ERROR}>
          {error}
        </span>
      )}
    </div>
  );
}
