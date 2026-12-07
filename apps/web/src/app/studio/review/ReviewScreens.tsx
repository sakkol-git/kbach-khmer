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
  ArtworkSpecimen,
  ArtworkThumb,
  RevisionHistory,
  RevisionSummary,
  RoleGate,
  StaleNotice,
  WorkflowStatusBadge,
  formatTime,
} from "../../../components/workflow/parts";
import {
  KIND_LABEL,
  WorkflowError,
  artworkKey,
  getRevision,
  latestRevision,
  reviewQueue,
  reviewableRevision,
  type Artwork,
  type AssetFields,
  type Revision,
} from "../../../lib/workflow/model";
import * as store from "../../../lib/workflow/store";
import { usePinnedAsset } from "../../../lib/workflow/usePinnedAsset";
import { RevisionDetails } from "../designer/DesignerScreens";

export function ReviewQueue() {
  const state = store.useWorkflowState();
  const hydrated = store.useHydrated();
  const queue = reviewQueue(state);

  return (
    <RoleGate role="reviewer">
      <div className="grid gap-6">
        <header className="grid gap-2">
          <h1>Review queue</h1>
          <p className="text-fg-muted">Submitted revisions waiting for a decision, oldest first.</p>
        </header>
        {!hydrated ? (
          <p className="text-fg-muted">Loading…</p>
        ) : queue.length === 0 ? (
          <EmptyState title="Nothing to review">
            <p>
              When a designer submits a revision, it appears here. Approved revisions move to the
              publisher.
            </p>
            <Link href="/studio" className={buttonClass("secondary")}>
              Studio overview
            </Link>
          </EmptyState>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.map((asset) => {
              const revision = latestRevision(asset);
              return (
                <li
                  key={asset.id}
                  className={cx(CARD, "flex flex-wrap items-center gap-4 p-4 sm:p-5")}
                >
                  <ArtworkThumb revision={revision} />
                  <div className="grid min-w-0 flex-1 gap-1">
                    <h2 className="text-lg">
                      {revision.fields.nameEn}{" "}
                      <span className="font-normal text-fg-muted">
                        · revision {revision.number}
                      </span>
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                      <span>{KIND_LABEL[asset.kind]}</span>
                      <WorkflowStatusBadge status={revision.status} />
                      <span>
                        Submitted {formatTime(revision.submittedAt)} by {asset.createdBy.name}
                      </span>
                      {revision.number > 1 ? <span>· resubmission</span> : null}
                    </div>
                  </div>
                  <Link
                    href={`/studio/review/${asset.id}/${revision.number}`}
                    className={buttonClass("primary", "md", "max-sm:w-full")}
                  >
                    Review revision {revision.number}
                    <span className="sr-only">: {revision.fields.nameEn}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </RoleGate>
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
  if (artwork.origin.type === "svg-import") {
    const { fileName, sha256 } = artwork.origin.source;
    return `${fileName} (SHA-256 ${sha256.slice(0, 12)}…)`;
  }
  return "a demonstration sample";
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
      <h2 id="changes-title" className="text-lg">
        Changes since revision {previous.number}
      </h2>
      {artworkChanged ? (
        <p className="text-sm">
          <strong>Artwork replaced:</strong> {describeArtwork(previous.fields.artwork)} →{" "}
          {describeArtwork(current.fields.artwork)}. The earlier review does not cover the new
          drawing; review it in full.
        </p>
      ) : (
        <p className="text-sm">
          Artwork unchanged (same{" "}
          {current.fields.artwork?.origin.type === "svg-import" ? "file checksum" : "geometry"}).
        </p>
      )}
      {changed.length === 0 ? (
        <p className="text-sm">No other fields changed.</p>
      ) : (
        <p className="text-sm">Changed: {changed.map((key) => FIELD_NAMES[key]).join(", ")}.</p>
      )}
      {artworkChanged && previous.fields.artwork ? (
        <div className="grid gap-2" data-asset={asset.id}>
          <span className="text-xs font-semibold text-fg-muted">
            Revision {previous.number} artwork
          </span>
          <ArtworkSpecimen
            artwork={previous.fields.artwork}
            color={previous.fields.color}
            enlarged={72}
            label={`Revision ${previous.number}`}
          />
        </div>
      ) : null}
    </section>
  );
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
  const { ready, asset, stale, refresh } = usePinnedAsset(id);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [error, setError] = useState<{ stale: boolean; text: string } | null>(null);
  const [done, setDone] = useState<"approved" | "changes-requested" | null>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  if (!ready) return <p className="text-fg-muted">Loading…</p>;
  if (!asset) {
    return (
      <RoleGate role="reviewer">
        <EmptyState title="Submission not found">
          <Link href="/studio/review" className={buttonClass("primary")}>
            Review queue
          </Link>
        </EmptyState>
      </RoleGate>
    );
  }

  const found = reviewableRevision(asset, revisionNumber);
  if (!found || found.status === "draft") {
    return (
      <RoleGate role="reviewer">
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
      </RoleGate>
    );
  }
  const revision: Revision = found;
  const latest = latestRevision(asset);
  // Decisions apply only to the latest revision while it awaits review.
  const decidable = revision.number === latest.number && revision.status === "submitted";
  const previous = getRevision(asset, revision.number - 1);
  const earlierFeedback = [...asset.history]
    .reverse()
    // Only the round this revision answers; older rounds are in the history.
    .find((event) => event.kind === "changes-requested" && event.revision === revision.number - 1);
  const target = { assetId: asset.id, revision: revision.number, expectedVersion: asset.version };

  function act(kind: "approve" | "changes") {
    setError(null);
    if (kind === "changes" && reason.trim().length < 10) {
      setReasonError("Write what the designer should change (at least 10 characters).");
      reasonRef.current?.focus();
      return;
    }
    try {
      if (kind === "changes") store.requestChanges(target, reason);
      else store.approveRevision(target, reason);
      setDone(kind === "changes" ? "changes-requested" : "approved");
      refresh();
      window.scrollTo({ top: 0 });
    } catch (caught) {
      if (caught instanceof WorkflowError) {
        if (caught.fieldErrors.reason) setReasonError(caught.fieldErrors.reason);
        setError({ stale: caught.code === "STALE", text: caught.message });
      } else {
        setError({ stale: false, text: "Something went wrong." });
      }
    }
  }

  return (
    <RoleGate role="reviewer">
      <div className="grid gap-6">
        <nav aria-label="Breadcrumb" className="text-sm">
          <Link href="/studio/review">Review queue</Link>
        </nav>
        <RevisionSummary asset={asset} revision={revision}>
          <p className="text-xs text-fg-muted">
            Submitted {formatTime(revision.submittedAt)} by {asset.createdBy.name}. You are viewing
            exactly this revision; it is read-only.
          </p>
          {revision.number !== latest.number ? (
            <p className="text-sm">
              The designer has since started revision {latest.number} (
              {latest.status === "draft" ? "a private draft" : latest.status}). This page still
              shows revision {revision.number} as submitted.
            </p>
          ) : null}
          {decidable ? (
            <a href="#decision" className={buttonClass("secondary", "md", "w-fit")}>
              Go to decision ↓
            </a>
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
                ? `Revision ${revision.number} approved. It moves to the publisher and stays private until published.`
                : `Changes requested on revision ${revision.number}. The designer will see your reason.`}
            </strong>
            <Link href="/studio/review" className="w-fit">
              Back to the review queue
            </Link>
          </div>
        ) : null}

        {stale && !error?.stale ? (
          <StaleNotice
            message="Someone acted on this submission in another window."
            onRefresh={refresh}
          />
        ) : null}

        {earlierFeedback ? (
          <FeedbackCallout event={earlierFeedback} heading="Your earlier feedback" />
        ) : null}

        <RevisionDetails asset={asset} revision={revision} />

        {previous ? <ChangesSince asset={asset} previous={previous} current={revision} /> : null}

        {decidable ? (
          <section
            id="decision"
            className={cx(CARD, "grid scroll-mt-24 gap-3 p-4 sm:p-5")}
            aria-labelledby={`${ids}-decide`}
          >
            <h2 id={`${ids}-decide`} className="text-lg">
              Decision on revision {revision.number}
            </h2>
            <div className={FIELD}>
              <label className={FIELD_LABEL} htmlFor={`${ids}-reason`}>
                Comment for the designer{" "}
                <span className="font-normal text-fg-muted">(required to request changes)</span>
              </label>
              <textarea
                ref={reasonRef}
                id={`${ids}-reason`}
                className={cx(INPUT, "min-h-24 py-2")}
                value={reason}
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
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={buttonClass("secondary", "md", "max-sm:flex-1")}
                onClick={() => act("changes")}
              >
                Request changes
              </button>
              <button
                type="button"
                className={buttonClass("primary", "md", "max-sm:flex-1")}
                onClick={() => act("approve")}
              >
                Approve revision {revision.number}
              </button>
            </div>
            <p className={FIELD_HELP}>
              Approval is a workflow decision in this demonstration. It does not mark the icon as
              culturally reviewed Khmer artwork.
            </p>
            {error?.stale ? (
              <StaleNotice
                message={error.text}
                onRefresh={() => {
                  setError(null);
                  refresh();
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
          events={asset.history}
          revisionHref={(number) => `/studio/review/${asset.id}/${number}`}
        />
      </div>
    </RoleGate>
  );
}
