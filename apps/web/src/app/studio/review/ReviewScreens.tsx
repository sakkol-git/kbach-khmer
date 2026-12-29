"use client";

import Link from "next/link";
import { useId, useRef, useState, type ReactNode } from "react";
import { isHexColor } from "kbach-khmer";
import { ArtworkDrawing } from "../../../components/ArtworkDrawing";
import { Compare } from "../../../components/Compare";
import {
  CARD,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  SEGMENT_ITEM,
  SEGMENT_TRACK,
  SELECT,
  STATUS_ERROR,
  buttonClass,
  cx,
} from "../../../components/ui";
import {
  ActualSizes,
  ArtworkSpecimen,
  EmptyState,
  FeedbackCallout,
  LoadingState,
  RefreshControl,
  RevisionHistory,
  ServiceError,
  SourceEvidence,
  StaleNotice,
  WorkRow,
  WorkflowStatusBadge,
  formatTime,
} from "../../../components/workflow/parts";
import { Pagination } from "../../../components/Pagination";
import { useStudio } from "../../../components/workflow/StudioGate";
import { applicationsApi } from "../../../lib/api/client";
import { drawingFill, stageTheme } from "../../../lib/artwork";
import {
  KIND_LABEL,
  artworkKey,
  getRevision,
  latestRevision,
  statusText,
  targetOf,
  type Application,
  type Artwork,
  type AssetFields,
  type AssetKind,
  type Revision,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { describeFailure, performWrite } from "../../../lib/workflow/write";
import { FieldList } from "../designer/DesignerScreens";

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
            When a designer submits a revision, it appears here. Approved revisions move to cultural
            review.
          </p>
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
            noun={["revision awaiting review", "revisions awaiting review"]}
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <WorkRow
                key={row.id}
                row={row}
                href={`/studio/review/${row.id}/${row.revision}`}
                action={`Review revision ${row.revision}`}
                note={
                  <>
                    <span>Submitted {formatTime(row.submittedAt)}</span>
                    {row.revision > 1 ? <span>· resubmission</span> : null}
                    {row.publishedRevision !== null ? (
                      <span>· public: revision {row.publishedRevision}</span>
                    ) : null}
                  </>
                }
              />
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
  culturalClaims: "Cultural claims",
  creator: "Creator",
  source: "Source",
  reuseTerms: "Reuse terms",
  permissionEvidence: "Permission evidence",
  color: "Default color",
};

function describeArtwork(artwork: Artwork | null): string {
  if (!artwork) return "no artwork";
  const { fileName, sha256 } = artwork.origin.source;
  return `${fileName} (SHA-256 ${sha256.slice(0, 12)}…)`;
}

/** What changed since the previous revision, so the reviewer can check the correction. */
function ChangesSince({
  previous,
  current,
}: {
  readonly previous: Revision;
  readonly current: Revision;
}) {
  const artworkChanged = artworkKey(previous.fields.artwork) !== artworkKey(current.fields.artwork);
  const changed = (Object.keys(FIELD_NAMES) as TextField[]).filter(
    // Claims are a list; the rest is text.
    (key) => JSON.stringify(previous.fields[key]) !== JSON.stringify(current.fields[key]),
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
    </section>
  );
}

type StageView = "Finished" | "Drawing" | "Compare";

/**
 * The artwork under review: finished, as a drawing, or against the revision
 * before it with a divider to drag, and always at the sizes it is used at.
 */
function ReviewStage({
  kind,
  artwork,
  color,
  name,
  number,
  previous,
}: {
  readonly kind: AssetKind;
  readonly artwork: Artwork | null;
  readonly color: string;
  readonly name: string;
  readonly number: number;
  readonly previous: Revision | undefined;
}) {
  const [view, setView] = useState<StageView>("Finished");
  if (!artwork) return <ArtworkSpecimen artwork={null} color={color} label={name} />;

  const { drawing } = artwork;
  const paint = isHexColor(color) ? color : "#000000";
  const before = previous?.fields.artwork;
  const comparable =
    previous !== undefined &&
    before != null &&
    (artworkKey(before) !== artworkKey(artwork) || previous.fields.color !== color);
  const views: StageView[] = ["Finished", "Drawing", ...(comparable ? (["Compare"] as const) : [])];
  const picture = (shown: Artwork, ink: string, label: string) => (
    <div
      role="img"
      aria-label={label}
      className={kind === "icon" ? "art-icon" : "art-border"}
      style={drawingFill(shown.drawing, kind === "horizontal-border", ink)}
    />
  );
  return (
    <section
      aria-label="Artwork"
      className="art-theme review-stage bg-canvas"
      data-theme={stageTheme(paint)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4">
        <div role="group" aria-label="Artwork view" className={SEGMENT_TRACK}>
          {views.map((id) => (
            <button
              key={id}
              type="button"
              className={SEGMENT_ITEM}
              aria-pressed={view === id}
              onClick={() => setView(id)}
            >
              {id}
              {id === "Compare" ? (
                <span className="max-sm:sr-only"> with revision {number - 1}</span>
              ) : null}
            </button>
          ))}
        </div>
        <span className="font-mono text-caption text-fg-muted">
          {drawing.width} × {drawing.height}, {color}
        </span>
      </div>
      <div className="review-art">
        {view === "Drawing" ? (
          <ArtworkDrawing
            drawing={drawing}
            repeats={kind === "horizontal-border"}
            name={name}
            color={paint}
          />
        ) : view === "Compare" && previous && before ? (
          <Compare
            className="py-6"
            label={`How much of revision ${previous.number} is shown`}
            beforeLabel={`Revision ${previous.number}`}
            afterLabel={`Revision ${number}`}
            before={picture(before, previous.fields.color, `Revision ${previous.number}`)}
            after={picture(artwork, paint, `Revision ${number}`)}
          />
        ) : (
          picture(artwork, paint, `${name}, enlarged`)
        )}
      </div>
      <div className="grid gap-3 border-t border-border-subtle p-4">
        <span className="text-caption text-fg-muted">
          {kind === "icon" ? "Actual size" : "Actual size, 48 and 24 px per unit"}
        </span>
        <ActualSizes kind={kind} drawing={drawing} color={paint} label={name} />
      </div>
    </section>
  );
}

/** What a decision led to. The buttons are gone, so keyboard focus moves here. */
export function Outcome({
  href,
  back,
  children,
}: {
  readonly href: string;
  readonly back: string;
  readonly children: ReactNode;
}) {
  return (
    <div
      ref={takeFocus}
      tabIndex={-1}
      role="status"
      className="grid gap-2 rounded-panel border border-success-text bg-success-subtle px-4 py-3 text-small"
    >
      <strong>✓ {children}</strong>
      <Link href={href} className="w-fit">
        {back}
      </Link>
    </div>
  );
}

function takeFocus(element: HTMLElement | null) {
  element?.focus();
}

/**
 * One revision under review, technical or cultural: the artwork large on the
 * left, the decision (`children`) always in view beside it, and the record,
 * what changed and the history below.
 */
export function ReviewWorkspace({
  app,
  revision,
  queue,
  refresh,
  notes,
  revisionHref,
  children,
}: {
  readonly app: Application;
  readonly revision: Revision;
  readonly queue: ReactNode;
  readonly refresh: ReactNode;
  /** Facts about this revision that belong under its name. */
  readonly notes?: ReactNode;
  readonly revisionHref?: (number: number) => string;
  readonly children: ReactNode;
}) {
  const { artwork, color, nameEn, nameKm } = revision.fields;
  const name = nameEn || `Untitled ${KIND_LABEL[app.kind].toLowerCase()}`;
  const previous = getRevision(app, revision.number - 1);
  const earlierFeedback = [...app.history]
    .reverse()
    // Only the round this revision answers; older rounds are in the history.
    .find((event) => event.kind === "changes-requested" && event.revision === revision.number - 1);
  return (
    <div className="grid gap-4">
      <nav
        aria-label="Breadcrumb"
        className="-my-2 flex flex-wrap items-center justify-between gap-3 text-small"
      >
        {queue}
        {refresh}
      </nav>
      <div className="review">
        <ReviewStage
          key={revision.number}
          kind={app.kind}
          artwork={artwork}
          color={color}
          name={name}
          number={revision.number}
          previous={previous}
        />
        <aside className="review-decision" aria-label="Revision and decision">
          <header className="grid justify-items-start gap-2">
            <h1 className="text-heading">{name}</h1>
            {nameKm ? (
              <p lang="km" className="text-subheading">
                {nameKm}
              </p>
            ) : null}
            <p className="text-small text-fg-muted">
              Revision {revision.number}, {KIND_LABEL[app.kind].toLowerCase()}, submitted{" "}
              {formatTime(revision.submittedAt)}
            </p>
            <WorkflowStatusBadge of={revision} />
            {notes}
          </header>
          {children}
        </aside>
        <div className="grid min-w-0 content-start gap-6">
          {earlierFeedback ? (
            <FeedbackCallout
              event={earlierFeedback}
              revision={previous}
              heading="Earlier feedback"
            />
          ) : null}
          {previous ? <ChangesSince previous={previous} current={revision} /> : null}
          <section className={cx(CARD, "grid gap-4 p-4 sm:p-6")} aria-labelledby="record-title">
            <h2 id="record-title" className="text-subheading">
              Name, credit and terms
            </h2>
            <FieldList kind={app.kind} fields={revision.fields} review={revision.culturalReview} />
            <p className={FIELD_HELP}>
              This is exactly revision {revision.number} of <code>{app.id}</code>, as loaded at
              version {app.version}. It is read-only.
            </p>
          </section>
          {artwork ? <SourceEvidence source={artwork.origin.source} /> : null}
          <RevisionHistory events={app.history} {...(revisionHref ? { revisionHref } : {})} />
        </div>
      </div>
    </div>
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
    <ReviewWorkspace
      app={app}
      revision={revision}
      queue={<Link href="/studio/review">Review queue</Link>}
      refresh={
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      }
      revisionHref={(number) => `/studio/review/${app.id}/${number}`}
      notes={
        <>
          {revision.number !== latest.number ? (
            <p className="text-small">
              The designer has since started revision {latest.number} (
              {latest.status === "draft" ? "a private draft" : statusText(latest).toLowerCase()}
              ). This page still shows revision {revision.number}.
            </p>
          ) : null}
          {ownWork && (
            <p className="text-small">Another reviewer must review your own submission.</p>
          )}
        </>
      }
    >
      {done ? (
        <Outcome href="/studio/review" back="Back to the review queue">
          {done === "approved"
            ? `Revision ${revision.number} approved. It moves to cultural review and stays private until published.`
            : `Changes requested on revision ${revision.number}. The designer will see your reason.`}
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
          id="decision"
          className="grid gap-4 border-t border-border-subtle pt-4"
          aria-labelledby={`${ids}-decide`}
          aria-busy={pending !== null}
        >
          <h2 id={`${ids}-decide`} className="sr-only">
            Decision on revision {revision.number}
          </h2>
          <fieldset key={revision.number} className="grid gap-2 text-small">
            <legend className="sr-only">Review checklist, for your reference</legend>
            {[
              "Shape, color and actual size look right.",
              "It matches its source and any earlier feedback.",
              "Name, credit, reuse terms and permission evidence are correct.",
            ].map((task) => (
              <label key={task} className="flex items-start gap-3">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-action" />
                {task}
              </label>
            ))}
          </fieldset>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-reason`}>
              Comment for the designer
            </label>
            <textarea
              ref={reasonRef}
              id={`${ids}-reason`}
              className={cx(INPUT, "min-h-20 py-2")}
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
                "Required to request changes: name the shape and the size."
              )}
            </span>
          </div>
          <div className="review-actions">
            <button
              type="button"
              className={buttonClass("secondary", "standard", "px-2!")}
              onClick={() => void act("changes")}
              disabled={pending !== null}
            >
              {pending === "changes" ? "Sending…" : "Request changes"}
            </button>
            <button
              type="button"
              className={buttonClass("primary", "standard", "px-2!")}
              onClick={() => void act("approve")}
              disabled={pending !== null}
            >
              {pending === "approve" ? "Approving…" : "Approve"}
            </button>
          </div>
          <p className={FIELD_HELP}>
            Approval is a visual and technical decision. A cultural reviewer must also approve this
            revision before it can be published.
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
    </ReviewWorkspace>
  );
}
