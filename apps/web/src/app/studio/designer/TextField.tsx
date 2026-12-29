import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { FIELD, FIELD_HELP, FIELD_LABEL, INPUT, STATUS_ERROR, cx } from "../../../components/ui";
import { ProblemText } from "../../../components/workflow/text";
import type { FieldErrors, FieldProblem } from "../../../lib/workflow/model";

/** A labelled text input of the draft form. Its element ID is `field-<name>`. */
export function TextField({
  name,
  label,
  value,
  onChange,
  error,
  help,
  required = false,
  multiline = false,
  lang,
}: {
  readonly name: keyof FieldErrors;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error: FieldProblem | undefined;
  readonly help?: ReactNode;
  readonly required?: boolean;
  readonly multiline?: boolean;
  readonly lang?: string | undefined;
}) {
  const t = useTranslations("designer.form");
  const id = `field-${name}`;
  const describedBy = [help ? `${id}-help` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  const common = {
    id,
    value,
    lang,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
    "aria-required": required || undefined,
  } as const;
  return (
    <div className={FIELD}>
      <label className={FIELD_LABEL} htmlFor={id}>
        {label}{" "}
        <span className="font-normal text-fg-muted">
          {required ? t("required") : t("optional")}
        </span>
      </label>
      {multiline ? (
        <textarea
          {...common}
          className={cx(INPUT, "min-h-20 py-2")}
          onChange={(event) => onChange(event.target.value)}
          rows={3}
        />
      ) : (
        <input {...common} className={INPUT} onChange={(event) => onChange(event.target.value)} />
      )}
      {help ? (
        <span id={`${id}-help`} className={FIELD_HELP}>
          {help}
        </span>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className={STATUS_ERROR}>
          <span aria-hidden="true">! </span>
          <ProblemText of={error} />
        </span>
      ) : null}
    </div>
  );
}
