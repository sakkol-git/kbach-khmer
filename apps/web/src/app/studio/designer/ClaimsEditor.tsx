import { useRef } from "react";
import {
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  SELECT,
  STATUS_ERROR,
  buttonClass,
} from "../../../components/ui";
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
          Cultural claims <span className="font-normal text-fg-muted">(optional)</span>
        </h3>
        <p className={FIELD_HELP}>
          One statement each about a name, meaning or use. A cultural reviewer decides on each.
          Accepted claims are shown publicly with their source. Add none rather than guess.
        </p>
        {errors.culturalClaims ? (
          <p className={STATUS_ERROR}>
            <span aria-hidden="true">! </span>
            {errors.culturalClaims}
          </p>
        ) : null}
      </div>
      {claims.map((claim, index) => {
        const number = index + 1;
        const key = `culturalClaims.${number}` as const;
        const kindError = errors[`${key}.kind`];
        const kind = CLAIM_KINDS.find(({ id }) => id === claim.kind);
        const edit = (patch: Partial<CulturalClaim>) =>
          onChange(claims.map((other, i) => (i === index ? { ...other, ...patch } : other)));
        return (
          <fieldset
            key={index}
            className="m-0 grid min-w-0 gap-4 rounded-control border border-border-subtle p-4"
          >
            <legend className={FIELD_LABEL}>Claim {number}</legend>
            <div className={FIELD}>
              <label className={FIELD_LABEL} htmlFor={`field-${key}.kind`}>
                Rests on <span className="font-normal text-fg-muted">(required to submit)</span>
              </label>
              <select
                id={`field-${key}.kind`}
                className={SELECT}
                value={claim.kind}
                aria-invalid={kindError ? true : undefined}
                aria-describedby={`field-${key}.kind-help`}
                onChange={(event) => edit({ kind: claimKindOf(event.target.value) ?? "" })}
              >
                <option value="">Choose…</option>
                {CLAIM_KINDS.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <span id={`field-${key}.kind-help`} className={kindError ? STATUS_ERROR : FIELD_HELP}>
                {kindError ?? kind?.help ?? "A recorded source, an expert’s advice or a choice."}
              </span>
            </div>
            <TextField
              name={`${key}.statement`}
              label="Statement"
              required
              multiline
              lang={langOf(claim.statement)}
              value={claim.statement}
              onChange={(statement) => edit({ statement })}
              error={errors[`${key}.statement`]}
            />
            <TextField
              name={`${key}.source`}
              label="Source of this statement"
              required
              lang={langOf(claim.source)}
              value={claim.source}
              onChange={(source) => edit({ source })}
              error={errors[`${key}.source`]}
              help="A book and page, a museum object, or the person who said it and when."
            />
            <TextField
              name={`${key}.scope`}
              label="Applies to"
              required
              lang={langOf(claim.scope)}
              value={claim.scope}
              onChange={(scope) => edit({ scope })}
              error={errors[`${key}.scope`]}
              help="The place, period or object the source describes, not all Khmer art."
            />
            <button
              type="button"
              className={buttonClass("ghost", "compact", "w-fit")}
              onClick={() => {
                onChange(claims.filter((_, i) => i !== index));
                addButton.current?.focus();
              }}
            >
              Remove claim {number}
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
        Add a claim
      </button>
    </section>
  );
}
