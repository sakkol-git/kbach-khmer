"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CARD, FIELD_HELP, STATUS_ERROR, buttonClass, cx } from "../../../components/ui";
import {
  EmptyState,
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
import { applicationsApi } from "../../../lib/api/client";
import {
  KIND_LABEL,
  approvalOf,
  getRevision,
  latestRevision,
  statusText,
  targetOf,
  type AssetKind,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { describeFailure, performWrite } from "../../../lib/workflow/write";
import { RevisionDetails } from "../designer/DesignerScreens";
import { KindFilter } from "../review/ReviewScreens";

const PAGE_SIZE = 20;

export function PublishQueue() {
  const [kind, setKind] = useState<AssetKind | "">("");
  const [page, setPage] = useState(0);
  const queue = useResource(JSON.stringify({ kind, page }), (signal) =>
    applicationsApi.publishQueue({ kind: kind || undefined, page, size: PAGE_SIZE }, signal),
  );

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1>Publish queue</h1>
        <p className="text-fg-muted">
          Technically and culturally approved revisions that are not public yet.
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
        <LoadingState label="Loading the publish queue…" />
      ) : queue.status === "error" ? (
        <ServiceError error={queue.error} onRetry={queue.refresh} what="the publish queue" />
      ) : queue.data.items.length === 0 ? (
        <EmptyState title={kind ? "Nothing of this type to publish" : "Nothing ready to publish"}>
          <p>Revisions appear here after both the technical and the cultural approval.</p>
          <Link href="/catalog" className={buttonClass("secondary")}>
            Browse the catalog
          </Link>
        </EmptyState>
      ) : (
        <>
          <Pager
            page={queue.data.page}
            totalPages={queue.data.totalPages}
            totalItems={queue.data.totalItems}
            noun={["approved revision", "approved revisions"]}
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <li key={row.id} className={cx(CARD, "flex flex-wrap items-center gap-4 p-4 sm:p-5")}>
                <div className="grid min-w-0 flex-1 gap-1">
                  <h2 className="text-lg">
                    {row.nameEn || row.id}{" "}
                    <span className="font-normal text-fg-muted">· revision {row.revision}</span>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                    <span className="font-mono">{row.id}</span>
                    <span>{KIND_LABEL[row.kind]}</span>
                    <WorkflowStatusBadge of={row} />
                    {row.culturallyApprovedAt ? (
                      <span>Culturally approved {formatTime(row.culturallyApprovedAt)}</span>
                    ) : null}
                    {row.publishedRevision !== null ? (
                      <span>· replaces public revision {row.publishedRevision}</span>
                    ) : null}
                  </div>
                </div>
                <Link
                  href={`/studio/publish/${row.id}`}
                  className={buttonClass("primary", "md", "max-sm:w-full")}
                >
                  Preview and publish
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

export function PublishAsset({ id }: { readonly id: string }) {
  const record = useApplication(id);
  const [error, setError] = useState<{ stale: boolean; text: string } | null>(null);
  const [published, setPublished] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  // Blocks a second click before React re-renders the disabled button.
  const busy = useRef(false);

  if (record.status === "loading") return <LoadingState label="Loading the submission…" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} what="this submission" />;
  }
  if (record.status === "not-found") {
    return (
      <EmptyState title="Submission not found">
        <Link href="/studio/publish" className={buttonClass("primary")}>
          Publish queue
        </Link>
      </EmptyState>
    );
  }

  const { app } = record;
  // The publisher sees the latest approved revision, or the latest one if none awaits publication.
  const latest = latestRevision(app);
  const approvedNumber =
    latest.status === "approved"
      ? latest.number
      : [...app.revisions].reverse().find((r) => r.status === "approved")?.number;
  const revision = getRevision(app, approvedNumber ?? latest.number) ?? latest;
  const approval = approvalOf(app, revision.number);
  const publishable = revision.status === "approved" && revision.culturallyApprovedAt !== null;
  const cultural = revision.culturalReview;

  async function publish() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await performWrite(
        () => applicationsApi.publish(targetOf(app, revision.number)),
        {
          id: app.id,
          expectedVersion: app.version,
          applied: (current) =>
            current.version === app.version + 1 && current.publishedRevision === revision.number,
        },
      );
      if (result.kind === "done") {
        record.adopt(result.app);
        setPublished(revision.number);
        window.scrollTo({ top: 0 });
        return;
      }
      setError({ stale: result.kind === "stale", text: describeFailure(result) });
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center justify-between gap-3 text-sm"
      >
        <Link href="/studio/publish">Publish queue</Link>
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      </nav>
      <RevisionSummary asset={app} revision={revision}>
        {approval ? (
          <p className="text-sm">
            <strong>Approved revision: {revision.number}</strong>, recorded as{" "}
            <code className="text-xs">{approval.by.name}</code> on {formatTime(approval.at)}.
            {approval.comment ? ` Note: “${approval.comment}”` : ""}
          </p>
        ) : null}
        {cultural?.decision === "approved" ? (
          <p className="text-sm">
            <strong>Cultural approval:</strong> {cultural.reviewerName}, {cultural.reviewedOn}.
            Evidence: {cultural.evidence}
          </p>
        ) : null}
        {app.publishedRevision !== null && app.publishedRevision !== revision.number ? (
          <p className="text-sm text-fg-muted">
            Visitors currently see revision {app.publishedRevision}. Publishing replaces it.
          </p>
        ) : null}
        {latest.number !== revision.number ? (
          <p className="text-sm text-fg-muted">
            The designer has started revision {latest.number} (
            {latest.status === "draft" ? "a private draft" : statusText(latest).toLowerCase()}
            ); it is not part of this publication.
          </p>
        ) : null}
      </RevisionSummary>

      {published !== null ? (
        <div
          role="status"
          className="grid gap-2 rounded-lg border border-success-text bg-success-subtle px-4 py-3"
        >
          <strong>✓ Revision {published} is published in the catalog.</strong>
          <div className="flex flex-wrap gap-3">
            <Link href={`/assets/${app.id}`} className={buttonClass("primary", "md", "w-fit")}>
              View public page
            </Link>
            <Link href="/studio/publish" className={buttonClass("secondary", "md", "w-fit")}>
              Back to the publish queue
            </Link>
          </div>
        </div>
      ) : app.publishedRevision !== null ? (
        <p className="text-sm">
          <Link href={`/assets/${app.id}`}>View the public page</Link> (revision{" "}
          {app.publishedRevision}).
        </p>
      ) : null}

      {record.stale && !error?.stale ? (
        <StaleNotice
          message={`Someone acted on this submission elsewhere (now revision ${record.live.currentRevision}: ${statusText(latestRevision(record.live)).toLowerCase()}). This page still shows what you opened, and publishing from it will be refused.`}
          onRefresh={() => void record.reload()}
        />
      ) : null}

      <RevisionDetails asset={app} revision={revision} />
      {publishable ? (
        <section className={cx(CARD, "grid gap-2 p-4 sm:p-5")} aria-busy={pending}>
          <button
            type="button"
            className={buttonClass("primary", "md", "w-full sm:w-fit")}
            onClick={() => void publish()}
            disabled={pending}
          >
            {pending ? "Publishing…" : `Publish revision ${revision.number} to the catalog`}
          </button>
          <p className={FIELD_HELP}>
            Publishes exactly revision {revision.number} as shown above. Visitors can then find it
            without signing in and see that it was culturally reviewed. Publishing does not add the
            asset to the npm package.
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
      ) : published === null ? (
        <section className={cx(CARD, "grid gap-2 p-4 sm:p-5")}>
          <h2 className="text-lg">Nothing to publish</h2>
          <p className="text-sm">
            Revision {revision.number} is {statusText(revision).toLowerCase()}. Only a technically
            and culturally approved revision can be published.
          </p>
        </section>
      ) : null}

      <RevisionHistory events={app.history} />
    </div>
  );
}
