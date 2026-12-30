"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { TECHNICAL_LIMITS, isHexColor, type LoaderMotion } from "kbach-khmer";
import { durationRange, type MovementSettings } from "kbach-khmer-svg-import";
import { LoaderArt } from "../../../components/LoaderArt";
import {
  CANVAS,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT_MONO,
  SELECT,
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import {
  MOTION_TYPES,
  fieldValue,
  middle,
  motionFields,
  newMotion,
  partShapes,
  tryLoader,
  withField,
  type LoaderArtwork,
  type MotionType,
} from "../../../lib/workflow/movement";

/**
 * How each part of a loader moves, with the result beside it. Nothing is saved
 * here: `onApply` gets the settings, which go into the SVG file, and the file
 * goes through the same upload and conversion as any other.
 */
export function MovementEditor({
  artwork,
  color,
  disabled,
  onApply,
}: {
  readonly artwork: LoaderArtwork;
  readonly color: string;
  readonly disabled: boolean;
  readonly onApply: (settings: MovementSettings) => void;
}) {
  const t = useTranslations("designer.movement");
  const ids = useId();
  const { drawing, movement } = artwork;
  const [parts, setParts] = useState(movement.parts);
  const [duration, setDuration] = useState(movement.duration.default);
  const [paused, setPaused] = useState(false);
  const centers = partShapes(artwork).map(middle);
  const { minLoaderDuration: shortest, maxLoaderDuration: longest } = TECHNICAL_LIMITS;
  const cycleOk = Number.isInteger(duration) && duration >= shortest && duration <= longest;
  const loader = cycleOk
    ? tryLoader({ ...artwork, movement: { duration: durationRange(duration), parts } }, color)
    : null;
  const nothingMoves = parts.every(({ motions }) => motions.length === 0);
  const changed =
    duration !== movement.duration.default ||
    JSON.stringify(parts) !== JSON.stringify(movement.parts);

  const setPart = (index: number, patch: Partial<(typeof parts)[number]>) =>
    setParts((all) => all.map((part, i) => (i === index ? { ...part, ...patch } : part)));

  return (
    <section
      aria-labelledby={`${ids}-title`}
      className="grid min-w-0 gap-4 rounded-panel border border-border-subtle p-4"
    >
      <div className="grid gap-1">
        <h3 id={`${ids}-title`} className="text-body">
          {t("title")}
        </h3>
        <p className={FIELD_HELP}>{t("help")}</p>
      </div>
      <div
        className={cx(CANVAS, "grid justify-items-center gap-2 p-4")}
        data-paused={paused || undefined}
      >
        {loader ? (
          <LoaderArt
            asset={loader}
            color={isHexColor(color) ? color : "#000000"}
            label={t("preview")}
            className="h-28 w-full"
          />
        ) : (
          <p role="status" className={cx(STATUS_ERROR, "grid h-28 max-w-sm content-center")}>
            {nothingMoves ? t("nothing") : t("invalid")}
          </p>
        )}
        <button
          type="button"
          className={buttonClass("ghost", "compact")}
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
        >
          {t("pause")}
        </button>
      </div>
      <label className={cx(FIELD, "max-w-sm")}>
        <span className={FIELD_LABEL}>{t("duration")}</span>
        <input
          type="number"
          className={cx(INPUT_MONO, "w-32!")}
          min={shortest}
          max={longest}
          step={100}
          defaultValue={duration}
          disabled={disabled}
          onChange={(event) => setDuration(event.target.valueAsNumber)}
        />
        <span className={FIELD_HELP}>{t("durationHelp", { min: shortest, max: longest })}</span>
      </label>
      <ul className="m-0 grid list-none gap-3 p-0">
        {parts.map((part, index) => {
          const [motion] = part.motions;
          const replace = (next: LoaderMotion) => setPart(index, { motions: [next] });
          return (
            <li
              key={part.name}
              className="grid min-w-0 gap-3 border-t border-border-subtle pt-3"
              role="group"
              aria-label={t("part", { name: part.name })}
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-small">
                <span className="min-w-24 flex-1">
                  <code className="break-all">{part.name}</code>
                </span>
                <select
                  className={cx(SELECT, "w-auto!")}
                  aria-label={t("movementOf", { name: part.name })}
                  value={part.motions.length > 1 ? "several" : (motion?.type ?? "still")}
                  disabled={disabled}
                  onChange={(event) => {
                    const type = event.target.value;
                    if (type === "still") setPart(index, { motions: [] });
                    else replace(newMotion(type as MotionType, centers[index]!, drawing));
                  }}
                >
                  {part.motions.length > 1 ? <option value="several">{t("several")}</option> : null}
                  <option value="still">{t("still")}</option>
                  {MOTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {t(`type.${type}`)}
                    </option>
                  ))}
                </select>
                <label className="flex min-h-control items-center gap-2">
                  <input
                    type="checkbox"
                    checked={part.step}
                    disabled={disabled}
                    onChange={(event) => setPart(index, { step: event.target.checked })}
                  />
                  {t("step")}
                </label>
              </div>
              {motion && part.motions.length === 1 ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {motion.type === "run" ? (
                    <label className={FIELD}>
                      <span className="text-caption">{t("direction")}</span>
                      <select
                        className={SELECT}
                        value={motion.direction}
                        disabled={disabled}
                        onChange={(event) =>
                          replace({ ...motion, direction: event.target.value as "left" | "right" })
                        }
                      >
                        <option value="right">{t("right")}</option>
                        <option value="left">{t("left")}</option>
                      </select>
                    </label>
                  ) : null}
                  {motionFields(motion.type, drawing).map(({ key, min, max, step }) => (
                    <label key={`${motion.type}-${key}`} className={cx(FIELD, "content-end")}>
                      <span className="text-caption">
                        {key === "from" && motion.type === "swing"
                          ? t("value.fromAngle")
                          : t(`value.${key}`)}
                      </span>
                      <input
                        type="number"
                        className={INPUT_MONO}
                        min={min}
                        max={max}
                        step={step}
                        defaultValue={fieldValue(motion, key)}
                        disabled={disabled}
                        onChange={(event) => {
                          const value = event.target.valueAsNumber;
                          if (Number.isFinite(value)) replace(withField(motion, key, value));
                        }}
                      />
                    </label>
                  ))}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className={FIELD_HELP}>{t("stepHelp")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={buttonClass("primary", "standard", "w-fit")}
          disabled={disabled || !changed || loader === null}
          onClick={() =>
            onApply({
              duration,
              parts: parts.map(({ name, step, motions }) => ({ name, step, motions })),
            })
          }
        >
          {t("apply")}
        </button>
        <span role="status" className={FIELD_HELP}>
          {changed ? t("notUsed") : null}
        </span>
      </div>
    </section>
  );
}
