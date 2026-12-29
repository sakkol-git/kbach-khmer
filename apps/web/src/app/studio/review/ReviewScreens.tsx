"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import {
  CARD,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  SELECT,
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import {
  ArtworkSpecimen,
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
  STATUS_LABEL,
  artworkKey,
  getRevision,
  latestRevision,
  targetOf,
  type Application,
  type Artwork,
  type AssetFields,
  type AssetKind,
  type Revision,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { describeFailure, performWrite } from "../../../lib/workflow/write";
import { RevisionDetails } from "../designer/DesignerScreens";

const PAGE_SIZE = 20;

/** Kind filter shared by the review and publish queues. */
export function KindFilter({
  value,
  onChange,
}: {
  readonly value: AssetKind | "";
  readonly onChange: (value: AssetKind | "") => void;
}) {
  const ids = useId();
  return (
    <div className="flex items-center gap-2 text-small">
      <label htmlFor={`${ids}-kind`} className="font-semibold">
        Type
      </label>
      <select
        id={`${ids}-kind`}
        className={cx(SELECT, "w-auto!")}
        value={value}
        onChange={(event) => onChange(event.target.value as AssetKind | "")}
      >
        <option value="">All types</option>
        <option value="icon">Icons</option>
        <option value="horizontal-border">Horizontal borders</option>
      </select>
    </div>
  );
}

export function ReviewQueue() {
  const [kind, setKind] = useState<AssetKind | "">("");
  const [page, setPage] = useState(0);
  const queue = useResource(JSON.stringify({ kind, page }), (signal) =>
    applicationsApi.reviewQueue({ kind: kind || undefined, page, size: PAGE_SIZE }, signal),
  );

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-heading">Review queue</h1>
        <p className="text-fg-muted">Submitted revisions waiting for a decision, oldest first.</p>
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
        <LoadingState label="Loading the review queue…" />
      ) : queue.status === "error" ? (
        <ServiceError error={queue.error} onRetry={queue.refresh} what="the review queue" />
      ) : queue.data.items.length === 0 ? (
        <EmptyState title={kind ? "Nothing of this type to review" : "Nothing to review"}>
          <p>
            When a designer submits a revision, it appears here. Approved revisions move to the
            publisher.
          </p>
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
            noun={["revision awaiting review", "revisions awaiting review"]}
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <li key={row.id} className={cx(CARD, "flex flex-wrap items-center gap-4 p-4 sm:p-5")}>
                <div className="grid min-w-0 flex-1 gap-1">
                  <h2 className="text-subheading">
                    {row.nameEn || row.id}{" "}
                    <span className="font-normal text-fg-muted">· revision {row.revision}</span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
                    <span className="font-mono">{row.id}</span>
                    <span>{KIND_LABEL[row.kind]}</span>
                    <WorkflowStatusBadge status={row.status} />
                    <span>Submitted {formatTime(row.submittedAt)}</span>
                    {row.revision > 1 ? <span>· resubmission</span> : null}
                    {row.publishedRevision !== null ? (
                      <span>· public: revision {row.publishedRevision}</span>
                    ) : null}
                  </div>
                </div>
                <Link
                  href={`/studio/review/${row.id}/${row.revision}`}
                  className={buttonClass("primary", "standard", "max-sm:w-full")}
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

type TextField = Exclude<keyof AssetFields, "artwork">;

const FIELD_NAMES: Record<TextField, string> = {
  nameEn: "Working name",
  nameKm: "Khmer name",
  purpose: "Purpose",
  summary: "Description",
  culturalNotes: "Cultural notes",
  creator: "Creator",
  source: "Source",
  reuseTerms: "Reuse terms",
  color: "Default color",
};

function describeArtwork(artwork: Artwork | null): string {
  if (!artwork) return "no artwork";
  const { fileName, sha256 } = artwork.origin.source;
  return `${fileName} (SHA-256 ${sha256.slice(0, 12)}…)`;
}

/** What changed since the previous revision, so the reviewer can check the correction. */
function ChangesSince({
  asset,
  previous,
  current,
}: {
  readonly asset: { id: string };
  readonly previous: Revision;
  readonly current: Revision;
}) {
  const artworkChanged = artworkKey(previous.fields.artwork) !== artworkKey(current.fields.artwork);
  const changed = (Object.keys(FIELD_NAMES) as TextField[]).filter(
    (key) => previous.fields[key] !== current.fields[key],
  );
  return (
    <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby="changes-title">
      <h2 id="changes-title" className="text-subheading">
        Changes since revision {previous.number}
      </h2>
      {artworkChanged ? (
        <p className="text-small">
          <strong>Artwork replaced:</strong> {describeArtwork(previous.fields.artwork)} →{" "}
          {describeArtwork(current.fields.artwork)}. The earlier review does not cover the new
          drawing; review it in full.
        </p>
      ) : (
        <p className="text-small">Artwork unchanged (same file checksum).</p>
      )}
      {changed.length === 0 ? (
        <p className="text-small">No other fields changed.</p>
      ) : (
        <p className="text-small">Changed: {changed.map((key) => FIELD_NAMES[key]).join(", ")}.</p>
      )}
      {artworkChanged || previous.fields.color !== current.fields.color ? (
        <div className="grid min-w-0 gap-3 lg:grid-cols-2" data-asset={asset.id}>
          {[previous, current].map((item) => (
            <div key={item.number} className="grid min-w-0 gap-2">
              <span className="text-small font-semibold">
                Revision {item.number} · {item.fields.color}
              </span>
              <ArtworkSpecimen
                artwork={item.fields.artwork}
                color={item.fields.color}
                enlarged={72}
                label={`Revision ${item.number}`}
              />
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** The given revision, or else the latest one that is not a private draft. */
function reviewableRevision(app: Application, number?: number): Revision | undefined {
  if (number !== undefined) return getRevision(app, number);
  return [...app.revisions].reverse().find((revision) => revision.status !== "draft");
}

export function ReviewAsset({
  id,
  revisionNumber,
}: {
  readonly id: string;
  /** A specific revision; otherwise the latest one that is not a private draft. */
  readonly revisionNumber?: number;
}) {
  const ids = useId();
  const { member } = useStudio();
  const record = useApplication(id);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [error, setError] = useState<{ stale: boolean; text: string } | null>(null);
  const [done, setDone] = useState<"approved" | "changes-requested" | null>(null);
  const [pending, setPending] = useState<"approve" | "changes" | null>(null);
  const busy = useRef(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  if (record.status === "loading") return <LoadingState label="Loading the revision…" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} what="this revision" />;
  }
  if (record.status === "not-found") {
    return (
      <EmptyState title="Submission not found">
        <Link href="/studio/review" className={buttonClass("primary")}>
          Review queue
        </Link>
      </EmptyState>
    );
  }

  const { app } = record;
  const found = reviewableRevision(app, revisionNumber);
  if (!found || found.status === "draft") {
    return (
      <EmptyState
        title={
          found ? `Revision ${found.number} is a private draft` : "This revision does not exist"
        }
      >
        <p>Reviewers see a revision once the designer submits it.</p>
        <Link href="/studio/review" className={buttonClass("primary")}>
          Review queue
        </Link>
      </EmptyState>
    );
  }
  const revision: Revision = found;
  const latest = latestRevision(app);
  // Decisions apply only to the working revision while it awaits review.
  const ownWork = member?.id === app.createdBy;
  const decidable =
    !ownWork && revision.number === latest.number && revision.status === "submitted";
  const previous = getRevision(app, revision.number - 1);
  const earlierFeedback = [...app.history]
    .reverse()
    // Only the round this revision answers; older rounds are in the history.
    .find((event) => event.kind === "changes-requested" && event.revision === revision.number - 1);

  async function act(kind: "approve" | "changes") {
    if (busy.current) return;
    setError(null);
    if (kind === "changes" && reason.trim().length < 10) {
      setReasonError("Write what the designer should change (at least 10 characters).");
      reasonRef.current?.focus();
      return;
    }
    busy.current = true;
    setPending(kind);
    try {
      // The exact revision and version this page shows: never newer content.
      const target = targetOf(app, revision.number);
      const expected = kind === "changes" ? "changes-requested" : "approved";
      const result = await performWrite(
        () =>
          kind === "changes"
            ? applicationsApi.requestChanges(target, reason)
            : applicationsApi.approve(target, reason),
        {
          id: app.id,
          expectedVersion: app.version,
          applied: (current) =>
            current.version === app.version + 1 &&
            getRevision(current, revision.number)?.status === expected,
        },
      );
      if (result.kind === "done") {
        record.adopt(result.app);
        setDone(expected);
        setReason("");
        window.scrollTo({ top: 0 });
        return;
      }
      if (result.kind === "rejected" && result.error.fieldErrors.reason) {
        setReasonError(result.error.fieldErrors.reason);
      }
      setError({ stale: result.kind === "stale", text: describeFailure(result) });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  return (
    <div className="grid gap-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center justify-between gap-3 text-small"
      >
        <Link href="/studio/review">Review queue</Link>
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      </nav>
      <RevisionSummary asset={app} revision={revision}>
        <p className="text-caption text-fg-muted">
          Submitted {formatTime(revision.submittedAt)}. You are viewing exactly revision{" "}
          {revision.number} as loaded at version {app.version}; it is read-only.
        </p>
        {revision.number !== latest.number ? (
          <p className="text-small">
            The designer has since started revision {latest.number} (
            {latest.status === "draft"
              ? "a private draft"
              : STATUS_LABEL[latest.status].toLowerCase()}
            ). This page still shows revision {revision.number}.
          </p>
        ) : null}
        {ownWork && <p className="text-small">Another reviewer must review your own submission.</p>}
        {decidable ? (
          <a href="#decision" className={buttonClass("secondary", "standard", "w-fit")}>
            Go to decision ↓
          </a>
        ) : null}
      </RevisionSummary>

      {done ? (
        <div
          role="status"
          className="grid gap-2 rounded-panel border border-success-text bg-success-subtle px-4 py-3 text-small"
        >
          <strong>
            ✓{" "}
            {done === "approved"
              ? `Revision ${revision.number} approved. It moves to the publisher and stays private until published.`
              : `Changes requested on revision ${revision.number}. The designer will see your reason.`}
          </strong>
          <Link href="/studio/review" className="w-fit">
            Back to the review queue
          </Link>
        </div>
      ) : null}

      {record.stale && !error?.stale ? (
        <StaleNotice
          message={`Someone acted on this submission elsewhere (now revision ${record.live.currentRevision}: ${STATUS_LABEL[record.live.currentStatus].toLowerCase()}). This page still shows what you opened, and a decision from it will be refused.`}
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
          id="decision"
          className={cx(CARD, "grid scroll-mt-24 gap-3 p-4 sm:p-5")}
          aria-labelledby={`${ids}-decide`}
          aria-busy={pending !== null}
        >
          <h2 id={`${ids}-decide`} className="text-subheading">
            Decision on revision {revision.number}
          </h2>
          <fieldset key={revision.number} className="grid gap-2 text-small">
            <legend className="pb-3 font-medium">Review checklist · for your reference</legend>
            {[
              "Inspect the shape, color and actual-size preview.",
              "Compare the artwork with its source and any earlier feedback.",
              "Check the name, credit and stated reuse terms.",
            ].map((task) => (
              <label key={task} className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 size-4 shrink-0 accent-action" />
                {task}
              </label>
            ))}
          </fieldset>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-reason`}>
              Comment for the designer{" "}
              <span className="font-normal text-fg-muted">
                (required to request changes; optional note when approving)
              </span>
            </label>
            <textarea
              ref={reasonRef}
              id={`${ids}-reason`}
              className={cx(INPUT, "min-h-24 py-2")}
              value={reason}
              maxLength={2000}
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError(null);
              }}
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={`${ids}-reason-help`}
            />
            <span id={`${ids}-reason-help`} className={reasonError ? STATUS_ERROR : FIELD_HELP}>
              {reasonError ? (
                <>
                  <span aria-hidden="true">! </span>
                  {reasonError}
                </>
              ) : (
                "Name the specific correction, e.g. which shape and at which size."
              )}
            </span>
          </div>
          <div className="sticky bottom-0 z-5 flex flex-wrap gap-2 bg-surface-raised py-3">
            <button
              type="button"
              className={buttonClass("secondary", "standard", "max-sm:flex-1")}
              onClick={() => void act("changes")}
              disabled={pending !== null}
            >
              {pending === "changes" ? "Sending…" : "Request changes"}
            </button>
            <button
              type="button"
              className={buttonClass("primary", "standard", "max-sm:flex-1")}
              onClick={() => void act("approve")}
              disabled={pending !== null}
            >
              {pending === "approve" ? "Approving…" : `Approve revision ${revision.number}`}
            </button>
          </div>
          <p className={FIELD_HELP}>
            Approval is a visual and technical workflow decision. It does not mark the artwork as
            culturally reviewed Khmer artwork.
          </p>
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

      <RevisionHistory
        events={app.history}
        revisionHref={(number) => `/studio/review/${app.id}/${number}`}
      />
    </div>
  );
}
