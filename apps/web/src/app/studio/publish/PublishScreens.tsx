"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../../components/Link";
import { useRef, useState, type ReactNode } from "react";
import { CARD, FIELD_HELP, STATUS_ERROR, buttonClass, cx } from "../../../components/ui";
import { OriginalText } from "../../../components/OriginalText";
import {
  ChangedElsewhere,
  EmptyState,
  LoadingState,
  RefreshControl,
  RevisionHistory,
  RevisionSummary,
  ServiceError,
  StaleNotice,
  WorkRow,
} from "../../../components/workflow/parts";
import { FailureText, useTime, type Failure } from "../../../components/workflow/text";
import { Pagination } from "../../../components/Pagination";
import { applicationsApi } from "../../../lib/api/client";
import {
  approvalOf,
  getRevision,
  latestRevision,
  statusKey,
  targetOf,
  type AssetKind,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { performWrite } from "../../../lib/workflow/write";
import { RevisionDetails } from "../designer/DesignerScreens";
import { KindFilter } from "../review/ReviewScreens";

const PAGE_SIZE = 20;

export function PublishQueue() {
  const t = useTranslations("review.queue");
  const studio = useTranslations("studio");
  const moments = useTranslations("workflow.time");
  const time = useTime();
  const [kind, setKind] = useState<AssetKind | "">("");
  const [page, setPage] = useState(0);
  const queue = useResource(JSON.stringify({ kind, page }), (signal) =>
    applicationsApi.publishQueue({ kind: kind || undefined, page, size: PAGE_SIZE }, signal),
  );

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-heading">{studio("title.publishQueue")}</h1>
        <p className="text-fg-muted">{t("publishText")}</p>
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
        <LoadingState of="publishQueue" />
      ) : queue.status === "error" ? (
        <ServiceError error={queue.error} onRetry={queue.refresh} of="publishQueue" />
      ) : queue.data.items.length === 0 ? (
        <EmptyState title={kind ? t("emptyPublishKind") : t("emptyPublish")}>
          <p>{t("emptyPublishText")}</p>
          <Link href="/catalog" className={buttonClass("secondary")}>
            {studio("browse")}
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
            unit="approved"
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <WorkRow
                key={row.id}
                row={row}
                href={`/studio/publish/${row.id}`}
                action={t("publishAction")}
                note={
                  <>
                    {row.culturallyApprovedAt ? (
                      <span>
                        {moments("culturallyApproved", { time: time(row.culturallyApprovedAt) })}
                      </span>
                    ) : null}
                    {row.publishedRevision !== null ? (
                      <span>· {t("replaces", { number: row.publishedRevision })}</span>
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

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;

/** A person's own words, for a tag in a message. */
const quoted = (text: string) =>
  function Quoted() {
    return <OriginalText>{text}</OriginalText>;
  };

export function PublishAsset({ id }: { readonly id: string }) {
  const t = useTranslations("review.publish");
  const studio = useTranslations("studio");
  const workflow = useTranslations("workflow");
  const time = useTime();
  const record = useApplication(id);
  const [error, setError] = useState<Failure | null>(null);
  const [published, setPublished] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  // Blocks a second click before React re-renders the disabled button.
  const busy = useRef(false);

  if (record.status === "loading") return <LoadingState of="submission" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} of="submission" />;
  }
  if (record.status === "not-found") {
    return (
      <EmptyState title={studio("notFound")}>
        <Link href="/studio/publish" className={buttonClass("primary")}>
          {studio("title.publishQueue")}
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
      setError(result);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <nav
        aria-label={studio("breadcrumb")}
        className="flex flex-wrap items-center justify-between gap-3 text-small"
      >
        <Link href="/studio/publish">{studio("title.publishQueue")}</Link>
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      </nav>
      <RevisionSummary asset={app} revision={revision}>
        {approval ? (
          <p className="text-small">
            {t.rich("approval", {
              number: revision.number,
              strong,
              name: () => <code className="text-caption">{approval.by.name}</code>,
              time: time(approval.at),
            })}{" "}
            {approval.comment ? t.rich("note", { note: quoted(approval.comment) }) : null}
          </p>
        ) : null}
        {cultural?.decision === "approved" ? (
          <p className="text-small">
            {t.rich("cultural", {
              strong,
              name: quoted(cultural.reviewerName),
              date: cultural.reviewedOn,
              evidence: quoted(cultural.evidence),
            })}
          </p>
        ) : null}
        {app.publishedRevision !== null && app.publishedRevision !== revision.number ? (
          <p className="text-small text-fg-muted">
            {t("replaces", { number: app.publishedRevision })}
          </p>
        ) : null}
        {latest.number !== revision.number ? (
          <p className="text-small text-fg-muted">
            {t("newer", { latest: latest.number, status: workflow(statusKey(latest)) })}
          </p>
        ) : null}
      </RevisionSummary>

      {published !== null ? (
        <div
          role="status"
          className="grid gap-2 rounded-panel border border-success-text bg-success-subtle px-4 py-3"
        >
          <strong>{t("done", { number: published })}</strong>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/assets/${app.id}`}
              className={buttonClass("primary", "standard", "w-fit")}
            >
              {studio("viewPublic")}
            </Link>
            <Link href="/studio/publish" className={buttonClass("secondary", "standard", "w-fit")}>
              {t("back")}
            </Link>
          </div>
        </div>
      ) : app.publishedRevision !== null ? (
        <p className="text-small">
          {t.rich("current", {
            number: app.publishedRevision,
            link: (chunks) => <Link href={`/assets/${app.id}`}>{chunks}</Link>,
          })}
        </p>
      ) : null}

      {record.stale && error?.kind !== "stale" ? (
        <ChangedElsewhere
          live={record.live}
          then="publishing"
          onRefresh={() => void record.reload()}
        />
      ) : null}

      <RevisionDetails asset={app} revision={revision} />
      {publishable ? (
        <section className={cx(CARD, "grid gap-2 p-4 sm:p-5")} aria-busy={pending}>
          <button
            type="button"
            className={buttonClass("primary", "standard", "w-full sm:w-fit")}
            onClick={() => void publish()}
            disabled={pending}
          >
            {pending ? t("publishing") : t("action", { number: revision.number })}
          </button>
          <p className={FIELD_HELP}>{t("help", { number: revision.number })}</p>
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
      ) : published === null ? (
        <section className={cx(CARD, "grid gap-2 p-4 sm:p-5")}>
          <h2 className="text-subheading">{t("nothing")}</h2>
          <p className="text-small">
            {t("nothingText", {
              number: revision.number,
              status: workflow(statusKey(revision)),
            })}
          </p>
        </section>
      ) : null}

      <RevisionHistory events={app.history} />
    </div>
  );
}
