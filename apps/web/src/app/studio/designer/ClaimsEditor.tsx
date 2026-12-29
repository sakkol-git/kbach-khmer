import { useTranslations } from "next-intl";
import { useRef } from "react";
import {
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  SELECT,
  STATUS_ERROR,
  buttonClass,
} from "../../../components/ui";
import { ProblemText } from "../../../components/workflow/text";
import {
  CLAIM_KINDS,
  EMPTY_CLAIM,
  MAX_CLAIMS,
  claimKindOf,
  langOf,
  type CulturalClaim,
} from "../../../lib/claims";
import type { FieldErrors } from "../../../lib/workflow/model";
import { TextField } from "./TextField";

/** Each cultural statement with its own source and scope, so it can be reviewed on its own. */
export function ClaimsEditor({
  claims,
  onChange,
  errors,
}: {
  readonly claims: readonly CulturalClaim[];
  readonly onChange: (claims: readonly CulturalClaim[]) => void;
  readonly errors: FieldErrors;
}) {
  const t = useTranslations("designer.claims");
  const form = useTranslations("designer.form");
  const kinds = useTranslations("workflow.claimKind");
  const addButton = useRef<HTMLButtonElement>(null);

  function add() {
    onChange([...claims, EMPTY_CLAIM]);
    const id = `field-culturalClaims.${claims.length + 1}.kind`;
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  return (
    <section className="grid gap-4" aria-labelledby="field-culturalClaims">
      <div className="grid gap-2">
        <h3 id="field-culturalClaims" tabIndex={-1} className={FIELD_LABEL}>
          {t("title")} <span className="font-normal text-fg-muted">{form("optional")}</span>
        </h3>
        <p className={FIELD_HELP}>{t("help")}</p>
        {errors.culturalClaims ? (
          <p className={STATUS_ERROR}>
            <span aria-hidden="true">! </span>
            <ProblemText of={errors.culturalClaims} />
          </p>
        ) : null}
      </div>
      {claims.map((claim, index) => {
        const number = index + 1;
        const key = `culturalClaims.${number}` as const;
        const kindError = errors[`${key}.kind`];

        const edit = (patch: Partial<CulturalClaim>) =>
          onChange(claims.map((other, i) => (i === index ? { ...other, ...patch } : other)));
        return (
          <fieldset
            key={index}
            className="m-0 grid min-w-0 gap-4 rounded-control border border-border-subtle p-4"
          >
            <legend className={FIELD_LABEL}>{t("number", { number })}</legend>
            <div className={FIELD}>
              <label className={FIELD_LABEL} htmlFor={`field-${key}.kind`}>
                {t("kind")} <span className="font-normal text-fg-muted">{form("required")}</span>
              </label>
              <select
                id={`field-${key}.kind`}
                className={SELECT}
                value={claim.kind}
                aria-invalid={kindError ? true : undefined}
                aria-describedby={`field-${key}.kind-help`}
                onChange={(event) => edit({ kind: claimKindOf(event.target.value) ?? "" })}
              >
                <option value="">{t("choose")}</option>
                {CLAIM_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {kinds(kind)}
                  </option>
                ))}
              </select>
              <span id={`field-${key}.kind-help`} className={kindError ? STATUS_ERROR : FIELD_HELP}>
                {kindError ? (
                  <ProblemText of={kindError} />
                ) : claim.kind ? (
                  t(`kindHelp.${claim.kind}`)
                ) : (
                  t("kindDefault")
                )}
              </span>
            </div>
            <TextField
              name={`${key}.statement`}
              label={t("statement")}
              required
              multiline
              lang={langOf(claim.statement)}
              value={claim.statement}
              onChange={(statement) => edit({ statement })}
              error={errors[`${key}.statement`]}
            />
            <TextField
              name={`${key}.source`}
              label={t("source")}
              required
              lang={langOf(claim.source)}
              value={claim.source}
              onChange={(source) => edit({ source })}
              error={errors[`${key}.source`]}
              help={t("sourceHelp")}
            />
            <TextField
              name={`${key}.scope`}
              label={t("scope")}
              required
              lang={langOf(claim.scope)}
              value={claim.scope}
              onChange={(scope) => edit({ scope })}
              error={errors[`${key}.scope`]}
              help={t("scopeHelp")}
            />
            <button
              type="button"
              className={buttonClass("ghost", "compact", "w-fit")}
              onClick={() => {
                onChange(claims.filter((_, i) => i !== index));
                addButton.current?.focus();
              }}
            >
              {t("remove", { number })}
            </button>
          </fieldset>
        );
      })}
      <button
        ref={addButton}
        type="button"
        className={buttonClass("secondary", "standard", "w-fit")}
        onClick={add}
        disabled={claims.length >= MAX_CLAIMS}
      >
        {t("add")}
      </button>
    </section>
  );
}
