"use client";

import { useTranslations } from "next-intl";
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
  AssetName,
  ArtworkSpecimen,
  ChangedElsewhere,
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
} from "../../../components/workflow/parts";
import { FailureText, ProblemText, useTime, type Failure } from "../../../components/workflow/text";
import { Pagination } from "../../../components/Pagination";
import { useStudio } from "../../../components/workflow/StudioGate";
import { applicationsApi } from "../../../lib/api/client";
import { LoaderArt } from "../../../components/LoaderArt";
import { drawingFill, stageTheme } from "../../../lib/artwork";
import { loaderDrawing } from "../../../lib/loader-art";
import { isLoaderArtwork, loaderOf } from "../../../lib/workflow/movement";
import {
  ASSET_KINDS,
  KIND_REPEAT,
  artworkKey,
  getRevision,
  latestRevision,
  problemsOf,
  statusKey,
  targetOf,
  type Application,
  type Artwork,
  type AssetFields,
  type AssetKind,
  type FieldProblem,
  type Revision,
} from "../../../lib/workflow/model";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { performWrite } from "../../../lib/workflow/write";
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
  const t = useTranslations("workflow.filter");
  const ids = useId();
  return (
    <div className="flex items-center gap-2 text-small">
      <label htmlFor={`${ids}-kind`} className="font-semibold">
        {t("label")}
      </label>
      <select
        id={`${ids}-kind`}
        className={cx(SELECT, "w-auto!")}
        value={value}
        onChange={(event) => onChange(event.target.value as AssetKind | "")}
      >
        <option value="">{t("all")}</option>
        {ASSET_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {t(kind)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ReviewQueue() {
  const t = useTranslations("review.queue");
  const studio = useTranslations("studio");
  const moments = useTranslations("workflow.time");
  const time = useTime();
  const [kind, setKind] = useState<AssetKind | "">("");
  const [page, setPage] = useState(0);
  const queue = useResource(JSON.stringify({ kind, page }), (signal) =>
    applicationsApi.reviewQueue({ kind: kind || undefined, page, size: PAGE_SIZE }, signal),
  );

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <h1 className="text-heading">{studio("title.reviewQueue")}</h1>
        <p className="text-fg-muted">{t("text")}</p>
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
        <LoadingState of="reviewQueue" />
      ) : queue.status === "error" ? (
        <ServiceError error={queue.error} onRetry={queue.refresh} of="reviewQueue" />
      ) : queue.data.items.length === 0 ? (
        <EmptyState title={kind ? t("emptyKind") : t("empty")}>
          <p>{t("emptyText")}</p>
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
            unit="awaitingReview"
            onPage={setPage}
          />
          <ul className="m-0 grid list-none gap-3 p-0">
            {queue.data.items.map((row) => (
              <WorkRow
                key={row.id}
                row={row}
                href={`/studio/review/${row.id}/${row.revision}`}
                action={t("action", { number: row.revision })}
                note={
                  <>
                    <span>{moments("submitted", { time: time(row.submittedAt) })}</span>
                    {row.revision > 1 ? <span>· {t("resubmission")}</span> : null}
                    {row.publishedRevision !== null ? (
                      <span>· {t("public", { number: row.publishedRevision })}</span>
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

const TEXT_FIELDS: readonly TextField[] = [
  "nameEn",
  "nameKm",
  "purpose",
  "summary",
  "culturalClaims",
  "creator",
  "source",
  "reuseTerms",
  "permissionEvidence",
  "color",
];

function describeArtwork(artwork: Artwork): string {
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
  const t = useTranslations("review.changes");
  const names = useTranslations("workflow.field");
  const artwork = ({ fields }: Revision) =>
    fields.artwork ? describeArtwork(fields.artwork) : t("noArtwork");
  const artworkChanged = artworkKey(previous.fields.artwork) !== artworkKey(current.fields.artwork);
  const changed = TEXT_FIELDS.filter(
    // Claims are a list; the rest is text.
    (key) => JSON.stringify(previous.fields[key]) !== JSON.stringify(current.fields[key]),
  );
  return (
    <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby="changes-title">
      <h2 id="changes-title" className="text-subheading">
        {t("title", { number: previous.number })}
      </h2>
      {artworkChanged ? (
        <p className="text-small">
          {t.rich("artwork", {
            before: artwork(previous),
            after: artwork(current),
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </p>
      ) : (
        <p className="text-small">{t("sameArtwork")}</p>
      )}
      {changed.length === 0 ? (
        <p className="text-small">{t("noFields")}</p>
      ) : (
        <p className="text-small">
          {t("fields", { fields: changed.map((key) => names(key)).join(", ") })}
        </p>
      )}
    </section>
  );
}

/** The class that gives a drawing its size on the stage. */
const ART_CLASS = { once: "art-icon", row: "art-border", area: "art-pattern" } as const;

type StageView = "finished" | "drawing" | "compare";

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
  const t = useTranslations("review.stage");
  const [view, setView] = useState<StageView>("finished");
  const [paused, setPaused] = useState(false);
  if (!artwork) return <ArtworkSpecimen artwork={null} color={color} label={name} />;

  const { drawing } = artwork;
  const paint = isHexColor(color) ? color : "#000000";
  const before = previous?.fields.artwork;
  const comparable =
    previous !== undefined &&
    before != null &&
    (artworkKey(before) !== artworkKey(artwork) || previous.fields.color !== color);
  const views: StageView[] = ["finished", "drawing", ...(comparable ? (["compare"] as const) : [])];
  const picture = (shown: Artwork, ink: string, label: string) =>
    isLoaderArtwork(shown) ? (
      <LoaderArt
        asset={loaderOf(shown, ink)}
        color={isHexColor(ink) ? ink : "#000000"}
        label={label}
        className="art-loader"
      />
    ) : (
      <div
        role="img"
        aria-label={label}
        className={ART_CLASS[KIND_REPEAT[kind]]}
        style={drawingFill(shown.drawing, KIND_REPEAT[kind], ink)}
      />
    );
  return (
    <section
      aria-label={t("label")}
      className="art-theme review-stage bg-canvas"
      data-theme={stageTheme(paint)}
      data-paused={paused || undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4">
        <div role="group" aria-label={t("view")} className={SEGMENT_TRACK}>
          {views.map((id) => (
            <button
              key={id}
              type="button"
              className={SEGMENT_ITEM}
              aria-pressed={view === id}
              onClick={() => setView(id)}
            >
              {id === "compare"
                ? t.rich("compare", {
                    number: number - 1,
                    more: (chunks) => <span className="max-sm:sr-only">{chunks}</span>,
                  })
                : t(id)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          {kind === "loader" ? (
            <button
              type="button"
              className={buttonClass("ghost", "compact")}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
            >
              {t("pause")}
            </button>
          ) : null}
          <span className="font-mono text-caption text-fg-muted">
            {drawing.width} × {drawing.height}, {color}
          </span>
        </div>
      </div>
      <div className="review-art">
        {view === "drawing" ? (
          <ArtworkDrawing
            drawing={isLoaderArtwork(artwork) ? loaderDrawing(loaderOf(artwork, paint)) : drawing}
            repeat={KIND_REPEAT[kind]}
            name={name}
            color={paint}
          />
        ) : view === "compare" && previous && before ? (
          <Compare
            className="py-6"
            label={t("amount", { number: previous.number })}
            beforeLabel={t("revision", { number: previous.number })}
            afterLabel={t("revision", { number })}
            before={picture(
              before,
              previous.fields.color,
              t("revision", { number: previous.number }),
            )}
            after={picture(artwork, paint, t("revision", { number }))}
          />
        ) : (
          picture(artwork, paint, t("enlarged", { name }))
        )}
      </div>
      <div className="grid gap-3 border-t border-border-subtle p-4">
        <span className="text-caption text-fg-muted">
          {t(
            (
              {
                icon: "actualIcon",
                "horizontal-border": "actualBorder",
                "repeating-pattern": "actualPattern",
                loader: "actualLoader",
              } as const
            )[kind],
          )}
        </span>
        <ActualSizes artwork={artwork} color={paint} label={name} />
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
  const t = useTranslations("review.page");
  const studio = useTranslations("studio");
  const workflow = useTranslations("workflow");
  const time = useTime();
  const { artwork, color, nameEn, nameKm } = revision.fields;
  const name = nameEn || workflow(`unnamed.${app.kind}`);
  const previous = getRevision(app, revision.number - 1);
  const earlierFeedback = [...app.history]
    .reverse()
    // Only the round this revision answers; older rounds are in the history.
    .find((event) => event.kind === "changes-requested" && event.revision === revision.number - 1);
  return (
    <div className="grid gap-4">
      <nav
        aria-label={studio("breadcrumb")}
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
        <aside className="review-decision" aria-label={t("aside")}>
          <header className="grid justify-items-start gap-2">
            <h1 className="text-heading">
              <AssetName kind={app.kind} nameEn={nameEn} />
            </h1>
            {nameKm ? (
              <p lang="km" className="text-subheading">
                {nameKm}
              </p>
            ) : null}
            <p className="text-small text-fg-muted">
              {t(`submitted.${app.kind}`, {
                number: revision.number,
                time: time(revision.submittedAt),
              })}
            </p>
            <WorkflowStatusBadge of={revision} />
            {notes}
          </header>
          {children}
        </aside>
        <div className="grid min-w-0 content-start gap-6">
          {earlierFeedback ? (
            <FeedbackCallout event={earlierFeedback} revision={previous} earlier />
          ) : null}
          {previous ? <ChangesSince previous={previous} current={revision} /> : null}
          <section className={cx(CARD, "grid gap-4 p-4 sm:p-6")} aria-labelledby="record-title">
            <h2 id="record-title" className="text-subheading">
              {t("record")}
            </h2>
            <FieldList kind={app.kind} fields={revision.fields} review={revision.culturalReview} />
            <p className={FIELD_HELP}>
              {t.rich("exact", {
                number: revision.number,
                id: app.id,
                version: app.version,
                code: (chunks) => <code>{chunks}</code>,
              })}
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
  const t = useTranslations("review");
  const studio = useTranslations("studio");
  const workflow = useTranslations("workflow");
  const ids = useId();
  const { member } = useStudio();
  const record = useApplication(id);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<FieldProblem | null>(null);
  const [error, setError] = useState<Failure | null>(null);
  const [done, setDone] = useState<"approved" | "changes-requested" | null>(null);
  const [pending, setPending] = useState<"approve" | "changes" | null>(null);
  const busy = useRef(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);

  if (record.status === "loading") return <LoadingState of="revision" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} of="revision" />;
  }
  if (record.status === "not-found") {
    return (
      <EmptyState title={studio("notFound")}>
        <Link href="/studio/review" className={buttonClass("primary")}>
          {studio("title.reviewQueue")}
        </Link>
      </EmptyState>
    );
  }

  const { app } = record;
  const found = reviewableRevision(app, revisionNumber);
  if (!found || found.status === "draft") {
    return (
      <EmptyState title={found ? t("page.private", { number: found.number }) : t("page.missing")}>
        <p>{t("page.notYet")}</p>
        <Link href="/studio/review" className={buttonClass("primary")}>
          {studio("title.reviewQueue")}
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
      setReasonError({ issue: "changes" });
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
      if (result.kind === "rejected") setReasonError(problemsOf(result.error).reason ?? null);
      setError(result);
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  return (
    <ReviewWorkspace
      app={app}
      revision={revision}
      queue={<Link href="/studio/review">{studio("title.reviewQueue")}</Link>}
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
              {t("page.newer", {
                latest: latest.number,
                status: workflow(statusKey(latest)),
                number: revision.number,
              })}
            </p>
          ) : null}
          {ownWork && <p className="text-small">{t("page.own")}</p>}
        </>
      }
    >
      {done ? (
        <Outcome href="/studio/review" back={t("decide.back")}>
          {t(done === "approved" ? "decide.approved" : "decide.changes", {
            number: revision.number,
          })}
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
          id="decision"
          className="grid gap-4 border-t border-border-subtle pt-4"
          aria-labelledby={`${ids}-decide`}
          aria-busy={pending !== null}
        >
          <h2 id={`${ids}-decide`} className="sr-only">
            {t("decide.title", { number: revision.number })}
          </h2>
          <fieldset key={revision.number} className="grid gap-2 text-small">
            <legend className="sr-only">{t("decide.checklist")}</legend>
            {(["look", "source", "record"] as const).map((task) => (
              <label key={task} className="flex items-start gap-3">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-action" />
                {t(`decide.check.${task}`)}
              </label>
            ))}
          </fieldset>
          <div className={FIELD}>
            <label className={FIELD_LABEL} htmlFor={`${ids}-reason`}>
              {t("decide.comment")}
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
                  <ProblemText of={reasonError} />
                </>
              ) : (
                t("decide.commentHelp")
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
              {pending === "changes" ? t("decide.sending") : t("decide.request")}
            </button>
            <button
              type="button"
              className={buttonClass("primary", "standard", "px-2!")}
              onClick={() => void act("approve")}
              disabled={pending !== null}
            >
              {pending === "approve" ? t("decide.approving") : t("decide.approve")}
            </button>
          </div>
          <p className={FIELD_HELP}>{t("decide.help")}</p>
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
