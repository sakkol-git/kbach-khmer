"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../../components/Link";
import { useId, useRef, useState } from "react";
import {
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import { OriginalText } from "../../../components/OriginalText";
import {
  ChangedElsewhere,
  EmptyState,
  LoadingState,
  RefreshControl,
  ServiceError,
  StaleNotice,
  WorkRow,
} from "../../../components/workflow/parts";
import { FailureText, ProblemText, useTime, type Failure } from "../../../components/workflow/text";
import { Pagination } from "../../../components/Pagination";
import { ClaimText } from "../../../components/ClaimText";
import { useStudio } from "../../../components/workflow/StudioGate";
import { applicationsApi } from "../../../lib/api/client";
import { isCompleteClaim, type CulturalClaim } from "../../../lib/claims";
import {
  CLAIM_VERDICTS,
  approvalOf,
  getRevision,
  latestRevision,
  problemsOf,
  targetOf,
  type AssetKind,
  type ClaimVerdict,
  type CulturalReviewInput,
  type FieldProblem,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { performWrite } from "../../../lib/workflow/write";
import { KindFilter, Outcome, ReviewWorkspace } from "../review/ReviewScreens";

const PAGE_SIZE = 20;

export function CulturalQueue() {
  const t = useTranslations("review.queue");
  const studio = useTranslations("studio");
  const moments = useTranslations("workflow.time");
  const time = useTime();
  const [kind, setKind] = useState<AssetKind | "">("");
  const [page, setPage] = useState(0);
  const queue = useResource(JSON.stringify({ kind, page }), (signal) =>
    applicationsApi.culturalQueue({ kind: kind || undefined, page, size: PAGE_SIZE }, signal),
  );

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-heading">{studio("title.culturalQueue")}</h1>
        <p className="text-fg-muted">{t("culturalText")}</p>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <KindFilter
          value={kind}
          onChange={(value) => {
            setKind(value);
            setPage(0);
          }}
        />
        {queue.status === "ready" ? (
          <RefreshControl
            refreshing={queue.refreshing}
            refreshError={queue.refreshError}
            onRefresh={queue.refresh}
          />
        ) : null}
      </div>
      {queue.status === "loading" ? (
        <LoadingState of="culturalQueue" />
      ) : queue.status === "error" ? (
        <ServiceError error={queue.error} onRetry={queue.refresh} of="culturalQueue" />
      ) : queue.data.items.length === 0 ? (
        <EmptyState title={kind ? t("emptyKind") : t("empty")}>
          <p>{t("emptyCulturalText")}</p>
          <Link href="/studio" className={buttonClass("secondary")}>
            {studio("overview")}
          </Link>
        </EmptyState>
      ) : (
        <>
          <Pagination
            label={studio("queuePages")}
            page={queue.data.page}
            size={queue.data.size}
            totalPages={queue.data.totalPages}
            totalItems={queue.data.totalItems}
            unit="awaitingCulturalReview"
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <WorkRow
                key={row.id}
                row={row}
                href={`/studio/cultural-review/${row.id}`}
                action={t("action", { number: row.revision })}
                note={<span>{moments("approved", { time: time(row.decidedAt) })}</span>}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** The reader's own current date, as an ISO date. */
function today(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

type Decision = CulturalReviewInput["decision"];
type Problems = Partial<Record<string, FieldProblem>>;

/** The reviewer's choice for one claim, while the form is open. */
interface ClaimChoice {
  readonly decision?: ClaimVerdict;
  readonly note: string;
}

const NO_CHOICE: ClaimChoice = { note: "" };

/** The API checks the same rules; this only saves a round trip. */
function problemsIn(input: CulturalReviewInput, claimCount: number): Problems {
  const problems: Problems = {};
  for (let claim = 1; claim <= claimCount; claim++) {
    const decided = input.claims.find((choice) => choice.claim === claim);
    if (!decided) {
      if (input.decision === "approved")
        problems[`claims.${claim}.decision`] = { issue: "claimUndecided" };
    } else if (decided.decision !== "accepted" && decided.note.trim().length < 10) {
      problems[`claims.${claim}.note`] = { issue: "claimReason" };
    }
  }
  if (!input.reviewerName.trim()) problems.reviewerName = { issue: "reviewerName" };
  if (!input.reviewedOn) problems.reviewedOn = { issue: "reviewedOn" };
  if (input.decision === "approved" && !input.evidence.trim()) {
    problems.evidence = { issue: "evidence" };
  }
  if (input.decision === "changes-requested" && input.note.trim().length < 10) {
    problems.note = { issue: "changes" };
  }
  return problems;
}

export function CulturalReviewAsset({ id }: { readonly id: string }) {
  const t = useTranslations("review.cultural");
  const shared = useTranslations("review.decide");
  const studio = useTranslations("studio");
  const moments = useTranslations("workflow.time");
  const time = useTime();
  const ids = useId();
  const { member } = useStudio();
  const record = useApplication(id);
  // Empty on purpose: the person who decided is often not the member recording it.
  const [form, setForm] = useState({
    reviewerName: "",
    reviewedOn: today(),
    evidence: "",
    note: "",
  });
  const [choices, setChoices] = useState<Readonly<Record<number, ClaimChoice>>>({});
  const [problems, setProblems] = useState<Problems>({});
  const [error, setError] = useState<Failure | null>(null);
  const [done, setDone] = useState<Decision | null>(null);
  const [pending, setPending] = useState<Decision | null>(null);
  // Blocks a second click before React re-renders the disabled buttons.
  const busy = useRef(false);
  const section = useRef<HTMLElement>(null);

  if (record.status === "loading") return <LoadingState of="revision" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} of="revision" />;
  }
  if (record.status === "not-found") {
    return (
      <EmptyState title={t("notHere")}>
        <p>{t("notHereText")}</p>
        <Link href="/studio/cultural-review" className={buttonClass("primary")}>
          {studio("title.culturalQueue")}
        </Link>
      </EmptyState>
    );
  }

  const { app } = record;
  const revision = latestRevision(app);
  const ownWork = member?.id === app.createdBy;
  const decidable =
    !ownWork && revision.status === "approved" && revision.culturallyApprovedAt === null;
  const approval = approvalOf(app, revision.number);

  function edit(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function choose(claim: number, patch: Partial<ClaimChoice>) {
    setChoices((current) => ({
      ...current,
      [claim]: { ...(current[claim] ?? NO_CHOICE), ...patch },
    }));
    setProblems((current) => ({
      ...current,
      [`claims.${claim}.decision`]: undefined,
      [`claims.${claim}.note`]: undefined,
    }));
  }

  /** The first control on the page with a problem. */
  function focusFirst(found: Problems) {
    const controls = section.current?.querySelectorAll<HTMLInputElement>("[name]:enabled") ?? [];
    [...controls].find((control) => found[control.name])?.focus();
  }

  async function decide(decision: Decision) {
    if (busy.current) return;
    setError(null);
    const claims = revision.fields.culturalClaims.flatMap((_, index) => {
      const choice = choices[index + 1];
      return choice?.decision
        ? [{ claim: index + 1, decision: choice.decision, note: choice.note }]
        : [];
    });
    const input: CulturalReviewInput = { ...form, decision, claims };
    const found = problemsIn(input, revision.fields.culturalClaims.length);
    setProblems(found);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }
    busy.current = true;
    setPending(decision);
    try {
      // The exact revision and version this page shows: never newer content.
      const result = await performWrite(
        () => applicationsApi.reviewCulturally(targetOf(app, revision.number), input),
        {
          id: app.id,
          expectedVersion: app.version,
          applied: (current) =>
            current.version === app.version + 1 &&
            getRevision(current, revision.number)?.culturalReview?.decision === decision,
        },
      );
      if (result.kind === "done") {
        record.adopt(result.app);
        setDone(decision);
        window.scrollTo({ top: 0 });
        return;
      }
      if (result.kind === "rejected") {
        const refused = problemsOf(result.error);
        setProblems(refused);
        focusFirst(refused);
      }
      setError(result);
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  const control = (name: keyof typeof form) => ({
    id: `${ids}-${name}`,
    name,
    value: form[name],
    "aria-invalid": problems[name] ? true : undefined,
    "aria-describedby": `${ids}-${name}-help`,
  });
  const help = (name: keyof typeof form) => {
    const problem = problems[name];
    return (
      <span id={`${ids}-${name}-help`} className={problem ? STATUS_ERROR : FIELD_HELP}>
        {problem ? <ProblemText of={problem} /> : t(`${name}Help`)}
      </span>
    );
  };

  return (
    <ReviewWorkspace
      app={app}
      revision={revision}
      queue={<Link href="/studio/cultural-review">{studio("title.culturalQueue")}</Link>}
      refresh={
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      }
      notes={
        <>
          {approval ? (
            <p className="text-small text-fg-muted">
              {approval.comment
                ? t.rich("technical", {
                    time: time(approval.at),
                    note: () => <OriginalText>{approval.comment ?? ""}</OriginalText>,
                  })
                : moments("approved", { time: time(approval.at) })}
            </p>
          ) : null}
          {ownWork ? <p className="text-small">{t("own")}</p> : null}
        </>
      }
    >
      {done ? (
        <Outcome href="/studio/cultural-review" back={t("back")}>
          {t(done === "approved" ? "approved" : "changes", { number: revision.number })}
        </Outcome>
      ) : null}

      {record.stale && error?.kind !== "stale" ? (
        <ChangedElsewhere
          live={record.live}
          then="deciding"
          onRefresh={() => void record.reload()}
        />
      ) : null}

      {decidable ? (
        <section
          ref={section}
          className="grid gap-4 border-t border-border-subtle pt-4"
          aria-labelledby={`${ids}-decide`}
          aria-busy={pending !== null}
        >
          <div className="grid gap-1">
            <h2 id={`${ids}-decide`} className="text-body font-semibold">
              {t("title", { number: revision.number })}
            </h2>
            <p className="text-small text-fg-muted">{t("text")}</p>
          </div>
          {revision.fields.culturalClaims.map((claim, index) => {
            const number = index + 1;
            return (
              <ClaimDecisionField
                key={number}
                number={number}
                claim={claim}
                choice={choices[number] ?? NO_CHOICE}
                problems={problems}
                onChange={(patch) => choose(number, patch)}
              />
            );
          })}
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-reviewerName`}>
              {t("reviewerName")}
            </label>
            <input
              {...control("reviewerName")}
              className={INPUT}
              maxLength={100}
              autoComplete="off"
              onChange={(event) => edit("reviewerName", event.target.value)}
            />
            {help("reviewerName")}
          </div>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-reviewedOn`}>
              {t("reviewedOn")}
            </label>
            <input
              {...control("reviewedOn")}
              type="date"
              className={INPUT}
              max={today()}
              onChange={(event) => edit("reviewedOn", event.target.value)}
            />
            {help("reviewedOn")}
          </div>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-evidence`}>
              {t("evidence")} <span className="font-normal text-fg-muted">{t("evidenceNeed")}</span>
            </label>
            <input
              {...control("evidence")}
              className={INPUT}
              maxLength={500}
              onChange={(event) => edit("evidence", event.target.value)}
            />
            {help("evidence")}
          </div>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-note`}>
              {t("note")} <span className="font-normal text-fg-muted">{t("noteNeed")}</span>
            </label>
            <textarea
              {...control("note")}
              className={cx(INPUT, "min-h-20 py-2")}
              maxLength={2000}
              onChange={(event) => edit("note", event.target.value)}
            />
            {help("note")}
          </div>
          <p className={FIELD_HELP}>{t("privacy")}</p>
          <div className="review-actions">
            <button
              type="button"
              className={buttonClass("secondary", "standard", "px-2!")}
              onClick={() => void decide("changes-requested")}
              disabled={pending !== null}
            >
              {pending === "changes-requested" ? shared("sending") : shared("request")}
            </button>
            <button
              type="button"
              className={buttonClass("primary", "standard", "px-2!")}
              onClick={() => void decide("approved")}
              disabled={pending !== null}
            >
              {pending === "approved" ? t("recording") : t("record")}
            </button>
          </div>
          {error?.kind === "stale" ? (
            <StaleNotice
              message={<FailureText of={error} />}
              onRefresh={() => {
                setError(null);
                void record.reload();
              }}
            />
          ) : error ? (
            <p role="alert" className={STATUS_ERROR}>
              <FailureText of={error} />
            </p>
          ) : null}
        </section>
      ) : null}
    </ReviewWorkspace>
  );
}

/** One claim and the decision on it. */
function ClaimDecisionField({
  number,
  claim,
  choice,
  problems,
  onChange,
}: {
  readonly number: number;
  readonly claim: CulturalClaim;
  readonly choice: ClaimChoice;
  readonly problems: Problems;
  readonly onChange: (patch: Partial<ClaimChoice>) => void;
}) {
  const t = useTranslations("review.cultural");
  const verdicts = useTranslations("workflow.claimVerdict");
  const id = useId();
  const name = `claims.${number}`;
  const problem = problems[`${name}.decision`];
  const noteProblem = problems[`${name}.note`];
  const complete = isCompleteClaim(claim);
  return (
    <fieldset
      className="m-0 grid min-w-0 gap-3 rounded-control border border-border-subtle p-3 text-small"
      aria-describedby={problem || !complete ? `${id}-help` : undefined}
    >
      <legend className={FIELD_LABEL}>{t("claim", { number })}</legend>
      <ClaimText claim={claim} />
      <div className="flex flex-wrap gap-x-4">
        {CLAIM_VERDICTS.map((verdict) => (
          <label key={verdict} className="flex min-h-control items-center gap-2">
            <input
              type="radio"
              name={`${name}.decision`}
              className="size-4 accent-action"
              checked={choice.decision === verdict}
              disabled={verdict === "accepted" && !complete}
              onChange={() => onChange({ decision: verdict })}
            />
            {verdicts(verdict)}
          </label>
        ))}
      </div>
      {problem || !complete ? (
        <span id={`${id}-help`} className={problem ? STATUS_ERROR : FIELD_HELP}>
          {problem ? <ProblemText of={problem} /> : t("incomplete")}
        </span>
      ) : null}
      {choice.decision && choice.decision !== "accepted" ? (
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${id}-note`}>
            {t(`why.${choice.decision}`, { number })}
          </label>
          <textarea
            id={`${id}-note`}
            name={`${name}.note`}
            className={cx(INPUT, "min-h-20 py-2")}
            maxLength={2000}
            value={choice.note}
            aria-invalid={noteProblem ? true : undefined}
            aria-describedby={`${id}-note-help`}
            onChange={(event) => onChange({ note: event.target.value })}
          />
          <span id={`${id}-note-help`} className={noteProblem ? STATUS_ERROR : FIELD_HELP}>
            {noteProblem ? <ProblemText of={noteProblem} /> : t("whyHelp")}
          </span>
        </div>
      ) : null}
    </fieldset>
  );
}
