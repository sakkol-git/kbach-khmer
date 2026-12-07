"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { renderIcon } from "kbach-khmer";
import { StatusBadge } from "../../../components/StatusBadge";
import { CANVAS, CARD, FIELD_HELP, STATUS_ERROR, buttonClass, cx } from "../../../components/ui";
import {
  DemoContentBadge,
  EmptyState,
  ArtworkThumb,
  RevisionHistory,
  RevisionSummary,
  RoleGate,
  StaleNotice,
  WorkflowStatusBadge,
  formatTime,
} from "../../../components/workflow/parts";
import { PURPOSE_LABEL } from "../../../lib/catalog";
import {
  KIND_LABEL,
  WorkflowError,
  approvalOf as findApproval,
  demoPublishable,
  latestRevision,
  publishQueue,
  releaseQueue,
  type Revision,
  type WorkflowAsset,
} from "../../../lib/workflow/model";
import { demoEntry } from "../../../lib/workflow/public";
import * as store from "../../../lib/workflow/store";
import { usePinnedAsset } from "../../../lib/workflow/usePinnedAsset";
import { RevisionDetails } from "../designer/DesignerScreens";

function approvalOf(asset: WorkflowAsset, revision: Revision) {
  return findApproval(asset, revision.number);
}

export function PublishQueue() {
  const state = store.useWorkflowState();
  const hydrated = store.useHydrated();
  const queue = publishQueue(state);
  const release = releaseQueue(state);

  return (
    <RoleGate role="publisher">
      <div className="grid gap-6">
        <header className="grid gap-2">
          <h1>Publish queue</h1>
          <p className="text-fg-muted">Approved revisions that are not public yet.</p>
        </header>
        {!hydrated ? (
          <p className="text-fg-muted">Loading…</p>
        ) : queue.length === 0 ? (
          <EmptyState title="Nothing ready to publish">
            <p>Revisions appear here after a reviewer approves them.</p>
            <Link href="/catalog?category=icon" className={buttonClass("secondary")}>
              See published icons
            </Link>
          </EmptyState>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.map((asset) => {
              const revision = latestRevision(asset);
              const approval = approvalOf(asset, revision);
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
                      <WorkflowStatusBadge status={revision.status} />
                      {approval ? (
                        <span>
                          Approved {formatTime(approval.at)} by {approval.by.name}
                        </span>
                      ) : null}
                      {asset.publishedRevision !== null ? (
                        <span>· replaces public revision {asset.publishedRevision}</span>
                      ) : null}
                    </div>
                  </div>
                  <Link
                    href={`/studio/publish/${asset.id}`}
                    className={buttonClass("primary", "md", "max-sm:w-full")}
                  >
                    Preview and publish
                    <span className="sr-only">: {revision.fields.nameEn}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {hydrated && release.length > 0 ? (
          <section className="grid gap-3" aria-labelledby="release-title">
            <h2 id="release-title" className="text-lg">
              Approved imported artwork: waiting for the release step
            </h2>
            <p className="text-sm text-fg-muted">
              Imported artwork becomes public through a release snapshot created by the API. This
              local demo does not simulate that step, so these cannot be published here.
            </p>
            <ul className="m-0 grid list-none gap-3 p-0">
              {release.map((asset) => {
                const revision = latestRevision(asset);
                return (
                  <li key={asset.id} className={cx(CARD, "flex flex-wrap items-center gap-4 p-4")}>
                    <ArtworkThumb revision={revision} />
                    <div className="grid min-w-0 flex-1 gap-1">
                      <h3 className="text-base">
                        {revision.fields.nameEn}{" "}
                        <span className="font-normal text-fg-muted">
                          · revision {revision.number}
                        </span>
                      </h3>
                      <span className="text-xs text-fg-muted">
                        {KIND_LABEL[asset.kind]} · approved, not published
                      </span>
                    </div>
                    <Link
                      href={`/studio/publish/${asset.id}`}
                      className={buttonClass("secondary", "md", "max-sm:w-full")}
                    >
                      View
                      <span className="sr-only">: {revision.fields.nameEn}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </RoleGate>
  );
}

/** How the public asset page will present this revision. */
function PublicPreview({
  asset,
  revision,
}: {
  readonly asset: WorkflowAsset;
  readonly revision: Revision;
}) {
  const entry = demoEntry(asset, revision);
  const large = renderIcon(entry.asset, { size: 96 });
  const small = renderIcon(entry.asset, { size: 24 });
  return (
    <section className="grid gap-2" aria-labelledby="preview-title">
      <h2 id="preview-title" className="text-lg">
        Public page preview
      </h2>
      <div className="rounded-xl border-2 border-dashed border-border-control p-4 sm:p-6">
        <div className="grid gap-4">
          <p className="font-mono text-xs text-fg-muted">/assets/{entry.id}</p>
          <div className="grid gap-1">
            <h3 className="text-2xl">{entry.nameEn}</h3>
            {entry.nameKm ? (
              <p className="text-lg" lang="km">
                {entry.nameKm}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <DemoContentBadge />
              <StatusBadge status={entry.asset.review.status} />
            </div>
          </div>
          <div className={cx(CANVAS, "flex flex-wrap items-end gap-6 p-5")}>
            <div
              role="img"
              aria-label={`${entry.nameEn}, enlarged`}
              style={iconStyle(large.dataUrl, 96)}
            />
            <div
              role="img"
              aria-label={`${entry.nameEn} at 24 pixels`}
              style={iconStyle(small.dataUrl, 24)}
            />
          </div>
          <p className="text-sm">{entry.summary}</p>
          <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(7rem,auto)_1fr] [&_dd]:m-0 [&_dd]:mb-2 [&_dd]:whitespace-pre-wrap sm:[&_dd]:mb-0 [&_dt]:text-fg-muted">
            <dt>Creator</dt>
            <dd>{entry.creator}</dd>
            <dt>Source</dt>
            <dd>{entry.source}</dd>
            <dt>Reuse terms</dt>
            <dd>{entry.reuseTerms}</dd>
            <dt>Purpose</dt>
            <dd>{PURPOSE_LABEL[entry.asset.purpose]}</dd>
            <dt>Package import</dt>
            <dd>None. Publishing on the website does not create a package export.</dd>
          </dl>
        </div>
      </div>
    </section>
  );
}

function iconStyle(dataUrl: string, size: number) {
  return { width: size, height: size, backgroundImage: dataUrl, backgroundSize: "100% 100%" };
}

export function PublishAsset({ id }: { readonly id: string }) {
  const { ready, asset, stale, refresh } = usePinnedAsset(id);
  const [error, setError] = useState<{ stale: boolean; text: string } | null>(null);
  const [published, setPublished] = useState<number | null>(null);
  // Blocks a second click before React re-renders the disabled button.
  const busy = useRef(false);

  if (!ready) return <p className="text-fg-muted">Loading…</p>;
  if (!asset) {
    return (
      <RoleGate role="publisher">
        <EmptyState title="Submission not found">
          <Link href="/studio/publish" className={buttonClass("primary")}>
            Publish queue
          </Link>
        </EmptyState>
      </RoleGate>
    );
  }

  const revision = latestRevision(asset);
  const approval = approvalOf(asset, revision);

  function publish() {
    if (busy.current || !asset) return;
    busy.current = true;
    setError(null);
    try {
      store.publishRevision({
        assetId: asset.id,
        revision: revision.number,
        expectedVersion: asset.version,
      });
      setPublished(revision.number);
      refresh();
    } catch (caught) {
      setError({
        stale: caught instanceof WorkflowError && caught.code === "STALE",
        text: caught instanceof Error ? caught.message : "Could not publish.",
      });
    } finally {
      busy.current = false;
    }
  }

  return (
    <RoleGate role="publisher">
      <div className="grid gap-6">
        <nav aria-label="Breadcrumb" className="text-sm">
          <Link href="/studio/publish">Publish queue</Link>
        </nav>
        <RevisionSummary asset={asset} revision={revision}>
          {approval ? (
            <p className="text-sm">
              <strong>Approved revision: {revision.number}</strong>, by {approval.by.name} on{" "}
              {formatTime(approval.at)}.{approval.comment ? ` Note: “${approval.comment}”` : ""}
            </p>
          ) : null}
          {asset.publishedRevision !== null && asset.publishedRevision !== revision.number ? (
            <p className="text-sm text-fg-muted">
              Visitors currently see revision {asset.publishedRevision}. Publishing replaces it.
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
              <Link href={`/assets/${asset.id}`} className={buttonClass("primary", "md", "w-fit")}>
                View in catalog
              </Link>
              <Link href="/studio/publish" className={buttonClass("secondary", "md", "w-fit")}>
                Back to the publish queue
              </Link>
            </div>
          </div>
        ) : null}

        {stale && published === null && !error?.stale ? (
          <StaleNotice
            message="Someone acted on this submission in another window."
            onRefresh={refresh}
          />
        ) : null}

        {revision.status === "approved" && !demoPublishable(asset, revision) ? (
          <section className={cx(CARD, "grid gap-2 p-4 sm:p-5")}>
            <h2 className="text-lg">Waiting for the release step</h2>
            <p className="text-sm">
              Revision {revision.number} uses imported artwork. It becomes public through a release
              snapshot that the API will create after cultural and rights review; this local demo
              does not simulate that, so there is nothing to publish here.
            </p>
          </section>
        ) : null}

        {revision.status === "approved" && demoPublishable(asset, revision) ? (
          <section className={cx(CARD, "grid gap-2 p-4 sm:p-5")}>
            <button
              type="button"
              className={buttonClass("primary", "md", "w-full sm:w-fit")}
              onClick={publish}
            >
              Publish revision {revision.number} to catalog
            </button>
            <p className={FIELD_HELP}>
              Publishes exactly revision {revision.number} as demonstration content. Visitors can
              then find it without signing in.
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

        {demoPublishable(asset, revision) ? (
          <PublicPreview asset={asset} revision={revision} />
        ) : (
          <RevisionDetails asset={asset} revision={revision} />
        )}
        <RevisionHistory events={asset.history} />
      </div>
    </RoleGate>
  );
}
