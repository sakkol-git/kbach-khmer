"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import {
  CARD,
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
  FeedbackCallout,
  LoadingState,
  Pager,
  RefreshControl,
  RevisionHistory,
  RevisionSummary,
  ServiceError,
  StaleNotice,
  WorkflowStatusBadge,
  formatTime,
} from "../../../components/workflow/parts";
import { useStudio } from "../../../components/workflow/StudioGate";
import { applicationsApi } from "../../../lib/api/client";
import {
  KIND_LABEL,
  approvalOf,
  getRevision,
  latestRevision,
  statusText,
  targetOf,
  type AssetKind,
  type CulturalReviewInput,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { describeFailure, performWrite } from "../../../lib/workflow/write";
import { RevisionDetails } from "../designer/DesignerScreens";
import { ChangesSince, KindFilter } from "../review/ReviewScreens";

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
        <h1>Cultural review queue</h1>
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
          <Pager
            page={queue.data.page}
            totalPages={queue.data.totalPages}
            totalItems={queue.data.totalItems}
            noun={["revision awaiting cultural review", "revisions awaiting cultural review"]}
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <li key={row.id} className={cx(CARD, "flex flex-wrap items-center gap-4 p-4 sm:p-5")}>
                <div className="grid min-w-0 flex-1 gap-1">
                  <h2 className="text-lg">
                    {row.nameEn || row.id}{" "}
                    {row.nameKm ? <span lang="km">{row.nameKm} </span> : null}
                    <span className="font-normal text-fg-muted">· revision {row.revision}</span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                    <span className="font-mono">{row.id}</span>
                    <span>{KIND_LABEL[row.kind]}</span>
                    <WorkflowStatusBadge of={row} />
                    <span>Technically approved {formatTime(row.decidedAt)}</span>
                  </div>
                </div>
                <Link
                  href={`/studio/cultural-review/${row.id}`}
                  className={buttonClass("primary", "md", "max-sm:w-full")}
                >
                  Review revision {row.revision}
                  <span className="sr-only">: {row.nameEn || row.id}</span>
                </Link>
              </li>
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

/** The API checks the same rules; this only saves a round trip. */
function problemsIn(input: CulturalReviewInput): Problems {
  const problems: Problems = {};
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
  const previous = getRevision(app, revision.number - 1);
  const earlierFeedback = [...app.history]
    .reverse()
    .find((event) => event.kind === "changes-requested" && event.revision === revision.number - 1);

  function edit(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setProblems((current) => ({ ...current, [field]: undefined }));
  }

  function focusFirst(found: Problems) {
    const first = ["reviewerName", "reviewedOn", "evidence", "note"].find((name) => found[name]);
    if (first) section.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  async function decide(decision: Decision) {
    if (busy.current) return;
    setError(null);
    const input: CulturalReviewInput = { ...form, decision };
    const found = problemsIn(input);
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
    <div className="grid gap-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center justify-between gap-3 text-sm"
      >
        <Link href="/studio/cultural-review">Cultural review queue</Link>
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      </nav>
      <RevisionSummary asset={app} revision={revision}>
        {approval ? (
          <p className="text-sm">
            Technically approved on {formatTime(approval.at)}.
            {approval.comment ? ` Note: “${approval.comment}”` : ""}
          </p>
        ) : null}
        {ownWork ? (
          <p className="text-sm">Another member must review your own submission.</p>
        ) : null}
      </RevisionSummary>

      {done ? (
        <div
          role="status"
          className="grid gap-2 rounded-lg border border-success-text bg-success-subtle px-4 py-3 text-sm"
        >
          <strong>
            ✓{" "}
            {done === "approved"
              ? `Cultural approval recorded for revision ${revision.number}. It moves to the publisher and stays private until published.`
              : `Changes requested on revision ${revision.number}. The designer will see your comment.`}
          </strong>
          <Link href="/studio/cultural-review" className="w-fit">
            Back to the cultural review queue
          </Link>
        </div>
      ) : null}

      {record.stale && !error?.stale ? (
        <StaleNotice
          message={`Someone acted on this submission elsewhere (now revision ${record.live.currentRevision}: ${statusText(latestRevision(record.live)).toLowerCase()}). This page still shows what you opened, and a decision from it will be refused.`}
          onRefresh={() => void record.reload()}
        />
      ) : null}

      {earlierFeedback ? (
        <FeedbackCallout event={earlierFeedback} heading="Earlier feedback" />
      ) : null}

      <RevisionDetails asset={app} revision={revision} />

      {previous ? <ChangesSince asset={app} previous={previous} current={revision} /> : null}

      {decidable ? (
        <section
          ref={section}
          className={cx(CARD, "grid gap-4 p-4 sm:p-5")}
          aria-labelledby={`${ids}-decide`}
          aria-busy={pending !== null}
        >
          <div className="grid gap-1">
            <h2 id={`${ids}-decide`} className="text-lg">
              Cultural decision on revision {revision.number}
            </h2>
            <p className="text-sm text-fg-muted">
              Check the Khmer and English names, the source and credit, the drawing, and every
              cultural statement. The decision covers exactly this revision.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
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
              {help(
                "reviewerName",
                "The person who made the decision, even if you are recording it for them.",
              )}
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
            {help(
              "evidence",
              "Where the decision can be checked, such as meeting notes, a message or a signed form.",
            )}
          </div>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-note`}>
              Comment{" "}
              <span className="font-normal text-fg-muted">(required to request changes)</span>
            </label>
            <textarea
              {...control("note")}
              className={cx(INPUT, "min-h-24 py-2")}
              maxLength={2000}
              onChange={(event) => edit("note", event.target.value)}
            />
            {help("note", "Name the correction and the reference it comes from.")}
          </div>
          <p className={FIELD_HELP}>
            The name, evidence and comment stay inside Studio. Visitors see only that the artwork
            was culturally reviewed, and the date.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass("secondary", "md", "max-sm:flex-1")}
              onClick={() => void decide("changes-requested")}
              disabled={pending !== null}
            >
              {pending === "changes-requested" ? "Sending…" : "Request changes"}
            </button>
            <button
              type="button"
              className={buttonClass("primary", "md", "max-sm:flex-1")}
              onClick={() => void decide("approved")}
              disabled={pending !== null}
            >
              {pending === "approved" ? "Recording…" : "Record cultural approval"}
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

      <RevisionHistory events={app.history} />
    </div>
  );
}
