"use client";

import Link from "next/link";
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
import {
  EmptyState,
  LoadingState,
  RefreshControl,
  ServiceError,
  StaleNotice,
  WorkRow,
  formatTime,
} from "../../../components/workflow/parts";
import { Pagination } from "../../../components/Pagination";
import { ClaimText } from "../../../components/ClaimText";
import { useStudio } from "../../../components/workflow/StudioGate";
import { applicationsApi } from "../../../lib/api/client";
import { isCompleteClaim, type CulturalClaim } from "../../../lib/claims";
import {
  CLAIM_VERDICT_LABEL,
  approvalOf,
  getRevision,
  latestRevision,
  statusText,
  targetOf,
  type AssetKind,
  type ClaimVerdict,
  type CulturalReviewInput,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { describeFailure, performWrite } from "../../../lib/workflow/write";
import { KindFilter, Outcome, ReviewWorkspace } from "../review/ReviewScreens";

const PAGE_SIZE = 20;

export function CulturalQueue() {
  const [kind, setKind] = useState<AssetKind | "">("");
  const [page, setPage] = useState(0);
  const queue = useResource(JSON.stringify({ kind, page }), (signal) =>
    applicationsApi.culturalQueue({ kind: kind || undefined, page, size: PAGE_SIZE }, signal),
  );

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-heading">Cultural review queue</h1>
        <p className="text-fg-muted">
          Technically approved revisions waiting for a cultural decision, oldest first.
        </p>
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
        <LoadingState label="Loading the cultural review queue…" />
      ) : queue.status === "error" ? (
        <ServiceError
          error={queue.error}
          onRetry={queue.refresh}
          what="the cultural review queue"
        />
      ) : queue.data.items.length === 0 ? (
        <EmptyState title={kind ? "Nothing of this type to review" : "Nothing to review"}>
          <p>Revisions appear here after a reviewer approves the drawing and its record.</p>
          <Link href="/studio" className={buttonClass("secondary")}>
            Studio overview
          </Link>
        </EmptyState>
      ) : (
        <>
          <Pagination
            label="Queue pages"
            page={queue.data.page}
            size={queue.data.size}
            totalPages={queue.data.totalPages}
            totalItems={queue.data.totalItems}
            noun={["revision awaiting cultural review", "revisions awaiting cultural review"]}
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <WorkRow
                key={row.id}
                row={row}
                href={`/studio/cultural-review/${row.id}`}
                action={`Review revision ${row.revision}`}
                note={<span>Technically approved {formatTime(row.decidedAt)}</span>}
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
type Problems = Partial<Record<string, string>>;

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
        problems[`claims.${claim}.decision`] = "Decide on this claim before approving.";
    } else if (decided.decision !== "accepted" && decided.note.trim().length < 10) {
      problems[`claims.${claim}.note`] = "Write why (at least 10 characters).";
    }
  }
  if (!input.reviewerName.trim())
    problems.reviewerName = "Enter the name of the person who made the decision.";
  if (!input.reviewedOn) problems.reviewedOn = "Enter the date of the decision.";
  if (input.decision === "approved" && !input.evidence.trim())
    problems.evidence = "Say where this decision can be checked, such as meeting notes.";
  if (input.decision === "changes-requested" && input.note.trim().length < 10)
    problems.note = "Write what the designer should change (at least 10 characters).";
  return problems;
}

export function CulturalReviewAsset({ id }: { readonly id: string }) {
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
  const [error, setError] = useState<{ stale: boolean; text: string } | null>(null);
  const [done, setDone] = useState<Decision | null>(null);
  const [pending, setPending] = useState<Decision | null>(null);
  // Blocks a second click before React re-renders the disabled buttons.
  const busy = useRef(false);
  const section = useRef<HTMLElement>(null);

  if (record.status === "loading") return <LoadingState label="Loading the revision…" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} what="this revision" />;
  }
  if (record.status === "not-found") {
    return (
      <EmptyState title="Nothing to review here">
        <p>This submission does not exist, or it is not waiting for a cultural decision.</p>
        <Link href="/studio/cultural-review" className={buttonClass("primary")}>
          Cultural review queue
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
        setProblems(result.error.fieldErrors);
        focusFirst(result.error.fieldErrors);
      }
      setError({ stale: result.kind === "stale", text: describeFailure(result) });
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
  const help = (name: keyof typeof form, text: string) => (
    <span id={`${ids}-${name}-help`} className={problems[name] ? STATUS_ERROR : FIELD_HELP}>
      {problems[name] ?? text}
    </span>
  );

  return (
    <ReviewWorkspace
      app={app}
      revision={revision}
      queue={<Link href="/studio/cultural-review">Cultural review queue</Link>}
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
              Technically approved {formatTime(approval.at)}
              {approval.comment ? `: “${approval.comment}”` : ""}
            </p>
          ) : null}
          {ownWork ? (
            <p className="text-small">Another member must review your own submission.</p>
          ) : null}
        </>
      }
    >
      {done ? (
        <Outcome href="/studio/cultural-review" back="Back to the cultural review queue">
          {done === "approved"
            ? `Cultural approval recorded for revision ${revision.number}. It moves to the publisher and stays private until published.`
            : `Changes requested on revision ${revision.number}. The designer will see your comment.`}
        </Outcome>
      ) : null}

      {record.stale && !error?.stale ? (
        <StaleNotice
          message={`Someone acted on this submission elsewhere (now revision ${record.live.currentRevision}: ${statusText(latestRevision(record.live)).toLowerCase()}). This page still shows what you opened, and a decision from it will be refused.`}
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
              Cultural decision on revision {revision.number}
            </h2>
            <p className="text-small text-fg-muted">
              Check both names, the source and credit, the drawing, and every cultural claim.
            </p>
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
              Cultural reviewer
            </label>
            <input
              {...control("reviewerName")}
              className={INPUT}
              maxLength={100}
              autoComplete="off"
              onChange={(event) => edit("reviewerName", event.target.value)}
            />
            {help("reviewerName", "Who decided, even if you are recording it for them.")}
          </div>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-reviewedOn`}>
              Decision date
            </label>
            <input
              {...control("reviewedOn")}
              type="date"
              className={INPUT}
              max={today()}
              onChange={(event) => edit("reviewedOn", event.target.value)}
            />
            {help("reviewedOn", "The public page shows this date.")}
          </div>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-evidence`}>
              Evidence <span className="font-normal text-fg-muted">(required to approve)</span>
            </label>
            <input
              {...control("evidence")}
              className={INPUT}
              maxLength={500}
              onChange={(event) => edit("evidence", event.target.value)}
            />
            {help("evidence", "Where to check it: meeting notes, a message, a signed form.")}
          </div>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-note`}>
              Comment{" "}
              <span className="font-normal text-fg-muted">(required to request changes)</span>
            </label>
            <textarea
              {...control("note")}
              className={cx(INPUT, "min-h-20 py-2")}
              maxLength={2000}
              onChange={(event) => edit("note", event.target.value)}
            />
            {help("note", "Name the correction and the reference it comes from.")}
          </div>
          <p className={FIELD_HELP}>
            The name, evidence and comments stay inside Studio. Visitors see only that the artwork
            was culturally reviewed, the date, and the claims you accept with their sources.
          </p>
          <div className="review-actions">
            <button
              type="button"
              className={buttonClass("secondary", "standard", "px-2!")}
              onClick={() => void decide("changes-requested")}
              disabled={pending !== null}
            >
              {pending === "changes-requested" ? "Sending…" : "Request changes"}
            </button>
            <button
              type="button"
              className={buttonClass("primary", "standard", "px-2!")}
              onClick={() => void decide("approved")}
              disabled={pending !== null}
            >
              {pending === "approved" ? "Recording…" : "Record approval"}
            </button>
          </div>
          {error?.stale ? (
            <StaleNotice
              message={error.text}
              onRefresh={() => {
                setError(null);
                void record.reload();
              }}
            />
          ) : error ? (
            <p role="alert" className={STATUS_ERROR}>
              {error.text}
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
      <legend className={FIELD_LABEL}>Claim {number}</legend>
      <ClaimText claim={claim} />
      <div className="flex flex-wrap gap-x-4">
        {(Object.keys(CLAIM_VERDICT_LABEL) as ClaimVerdict[]).map((verdict) => (
          <label key={verdict} className="flex min-h-control items-center gap-2">
            <input
              type="radio"
              name={`${name}.decision`}
              className="size-4 accent-action"
              checked={choice.decision === verdict}
              disabled={verdict === "accepted" && !complete}
              onChange={() => onChange({ decision: verdict })}
            />
            {CLAIM_VERDICT_LABEL[verdict]}
          </label>
        ))}
      </div>
      {problem || !complete ? (
        <span id={`${id}-help`} className={problem ? STATUS_ERROR : FIELD_HELP}>
          {problem ?? "It has no type, source or scope, so it cannot be accepted."}
        </span>
      ) : null}
      {choice.decision && choice.decision !== "accepted" ? (
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${id}-note`}>
            Why claim {number} is {choice.decision}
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
            {noteProblem ?? "Name any source that says otherwise. The claim stays private."}
          </span>
        </div>
      ) : null}
    </fieldset>
  );
}
