"use client";

import { useTranslations } from "next-intl";
import { Link } from "../Link";
import { useState, type ReactNode } from "react";
import { isHexColor, renderDrawing, type Drawing } from "kbach-khmer";
import { isApiError, sourcesApi, type ApiError } from "../../lib/api/client";
import { API_BASE_URL } from "../../lib/api/config";
import { TILE_EDGE, stageTheme } from "../../lib/artwork";
import { sha256Hex } from "../../lib/workflow/hash";
import {
  latestRevision,
  statusKey,
  type Application,
  type ApplicationSummary,
  type Artwork,
  type AssetKind,
  type HistoryEvent,
  type Progress,
  type Revision,
  type RevisionStatus,
  type SourceFile,
} from "../../lib/workflow/model";
import { isLoaderArtwork } from "../../lib/workflow/movement";
import type { Messages } from "../../i18n/messages";
import { ErrorText } from "../ErrorText";
import { OriginalText } from "../OriginalText";
import { MissingTile } from "../StateMessage";
import {
  CANVAS,
  CARD,
  FIELD_HELP,
  STATUS_ERROR,
  STATUS_SUCCESS,
  badgeClass,
  buttonClass,
  cx,
} from "../ui";
import { LoaderSizes, LoaderSpecimen } from "./LoaderSpecimen";
import { useTime } from "./text";

/** A glyph plus text for each status, so status never depends on color alone. */
const STATUS_STYLE: Record<
  RevisionStatus,
  { tone: Parameters<typeof badgeClass>[0]; glyph: string }
> = {
  draft: { tone: "neutral", glyph: "✎" },
  submitted: { tone: "strong", glyph: "◷" },
  "changes-requested": { tone: "warning", glyph: "!" },
  approved: { tone: "strong", glyph: "✓" },
  published: { tone: "success", glyph: "●" },
  superseded: { tone: "neutral", glyph: "○" },
};

export function WorkflowStatusBadge({ of }: { readonly of: Progress }) {
  const t = useTranslations("workflow");
  const style =
    of.status === "approved" && !of.culturallyApprovedAt
      ? STATUS_STYLE.submitted
      : STATUS_STYLE[of.status];
  return (
    <span className={badgeClass(style.tone)}>
      <span aria-hidden="true">{style.glyph}</span>
      {t(statusKey(of))}
    </span>
  );
}

/** Where the artwork came from. Its review state is the status badge's job. */
export function OriginBadge({ artwork }: { readonly artwork: Artwork | null }) {
  const t = useTranslations("workflow.origin");
  return <span className={badgeClass("neutral")}>{artwork ? t("imported") : t("none")}</span>;
}

export function KindBadge({ kind }: { readonly kind: AssetKind }) {
  const t = useTranslations("workflow.kind");
  return <span className={badgeClass("neutral")}>{t(kind)}</span>;
}

/** The message under `workflow.next`: who acts next on a revision with this status. */
function nextStepKey({ status, culturallyApprovedAt }: Progress) {
  if (status !== "approved") return status;
  return culturallyApprovedAt ? "approved.ready" : "approved.waiting";
}

const SPECIMEN_SIZES = [16, 24, 32, 48] as const;

/** A preview made from validated geometry by the library renderer (never uploaded markup). */
function drawingStyle(drawing: Drawing, color: string, width: number) {
  const render = renderDrawing(drawing, { color: isHexColor(color) ? color : "#000000", width });
  return {
    width: render.width,
    height: render.height,
    backgroundImage: render.dataUrl,
    backgroundSize: "100% 100%",
    backgroundRepeat: "no-repeat",
  };
}

function repeatStyle(
  drawing: Drawing,
  color: string,
  tileWidth: number,
  tiles: number | null,
  rows?: number,
) {
  const render = renderDrawing(drawing, {
    color: isHexColor(color) ? color : "#000000",
    width: tileWidth,
  });
  return {
    width: tiles === null ? "100%" : tileWidth * tiles,
    height: render.height * (rows ?? 1),
    backgroundImage: render.dataUrl,
    backgroundSize: `${render.width}px ${render.height}px`,
    // Only a border is trimmed: a pattern's rows must meet.
    ...(rows === undefined ? TILE_EDGE : {}),
    backgroundRepeat: rows === undefined ? "repeat-x" : "repeat",
    backgroundPosition: "left top",
  };
}

function NoArtwork() {
  const t = useTranslations("workflow.artwork");
  return (
    <div
      className={cx(
        CANVAS,
        "grid min-h-44 place-items-center gap-2 p-6 text-center text-small text-fg-muted",
      )}
    >
      <MissingTile className="h-8 max-w-sm" />
      <span>{t("none")}</span>
    </div>
  );
}

/**
 * A list row's artwork, drawn like the catalog's: an icon whole, a border as a
 * strip of repeats, a pattern over the whole square, a loader standing still. Decorative, because the row names the asset beside it.
 */
export function ArtworkThumb({
  kind,
  drawing,
  color,
}: {
  readonly kind: AssetKind;
  readonly drawing: Drawing | null;
  readonly color: string;
}) {
  if (!drawing) {
    return (
      <div
        aria-hidden="true"
        className="size-16 flex-none rounded-panel border border-dashed border-border"
      />
    );
  }
  // A loader may be a wide band or a tall column; both fit in the square.
  const isPattern = kind === "repeating-pattern";
  const fit = kind === "icon" ? 40 : 48 * Math.min(1, drawing.width / drawing.height);
  const style = isPattern
    ? { ...repeatStyle(drawing, color, fit / 1.5, null, 1), height: "100%" }
    : kind !== "horizontal-border"
      ? drawingStyle(drawing, color, fit)
      : { ...repeatStyle(drawing, color, 48, null), backgroundPosition: "center top" };
  return (
    <div
      aria-hidden="true"
      data-theme={stageTheme(isHexColor(color) ? color : "#000000")}
      className={cx(
        CANVAS,
        "art-theme grid size-16 flex-none grid-cols-[minmax(0,1fr)] overflow-hidden rounded-panel",
        !isPattern && "content-center",
        !isPattern && kind !== "horizontal-border" && "justify-items-center",
      )}
    >
      <div style={style} />
    </div>
  );
}

/** One submission in a list or queue: its artwork, name and state, and the next step. */
export function WorkRow({
  row,
  note,
  href,
  action,
  primary = true,
  heading: Heading = "h2",
}: {
  readonly row: ApplicationSummary;
  /** When it last moved, and anything else that helps decide what to open. */
  readonly note: ReactNode;
  readonly href: string;
  readonly action: string;
  readonly primary?: boolean;
  /** One level below the heading above the list. */
  readonly heading?: "h2" | "h3";
}) {
  const t = useTranslations("workflow");
  const name = <AssetName kind={row.kind} nameEn={row.nameEn} />;
  return (
    <li className={cx(CARD, "flex flex-wrap items-center gap-4 p-4 sm:p-5")}>
      <ArtworkThumb kind={row.kind} drawing={row.drawing} color={row.color} />
      <div className="grid min-w-0 flex-1 gap-1">
        <Heading className="text-subheading">
          {name}{" "}
          <span className="font-normal text-fg-muted">
            · {t("revision", { number: row.revision })}
          </span>
        </Heading>
        <div className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
          <span className="font-mono">{row.id}</span>
          <span>{t(`kind.${row.kind}`)}</span>
          <WorkflowStatusBadge of={row} />
          {note}
        </div>
      </div>
      <Link
        href={href}
        className={buttonClass(primary ? "primary" : "secondary", "standard", "max-sm:w-full")}
      >
        {action}
        <span className="sr-only">: {name}</span>
      </Link>
    </li>
  );
}

/** The English name as entered, or a label in the reader's language while there is none. */
export function AssetName({ kind, nameEn }: { readonly kind: AssetKind; readonly nameEn: string }) {
  const t = useTranslations("workflow");
  return nameEn ? <span lang="en">{nameEn}</span> : t(`unnamed.${kind}`);
}

/**
 * Artwork at the sizes it is used at: an icon at 16 to 48 px, a border at 48
 * and 24 px per unit, a pattern at 96 and 48 px per unit, a loader 24 to 80 px high.
 */
export function ActualSizes({
  artwork,
  color,
  label,
}: {
  readonly artwork: Artwork;
  readonly color: string;
  readonly label: string;
}) {
  const t = useTranslations("workflow.artwork");
  if (isLoaderArtwork(artwork))
    return <LoaderSizes artwork={artwork} color={color} label={label} />;
  const { kind, drawing } = artwork;
  if (kind === "horizontal-border") {
    return (
      <div className="grid gap-3" role="img" aria-label={t("actualBorder", { name: label })}>
        <div style={repeatStyle(drawing, color, 48, null)} />
        <div style={repeatStyle(drawing, color, 24, null)} />
      </div>
    );
  }
  if (kind === "repeating-pattern") {
    return (
      <div className="grid gap-3" role="img" aria-label={t("actualBorder", { name: label })}>
        <div style={repeatStyle(drawing, color, 96, null, 2)} />
        <div style={repeatStyle(drawing, color, 48, null, 3)} />
      </div>
    );
  }
  return (
    <ul
      className="m-0 flex list-none items-end gap-4 p-0"
      aria-label={t("actualIcon", { name: label })}
    >
      {SPECIMEN_SIZES.map((size) => (
        <li key={size} className="grid justify-items-center gap-1">
          <div
            style={drawingStyle(drawing, color, size)}
            role="img"
            aria-label={t("pixels", { size })}
          />
          <span className="font-mono text-caption text-fg-muted" aria-hidden="true">
            {size}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The artwork as it will be used. Icons: enlarged and at 16–48 px actual size.
 * Borders: one repeat unit with its edges marked, then several units side by
 * side (enlarged and at actual size) so the seam can be inspected. Patterns:
 * the same, with rows below each other too. Loaders:
 * moving, at rest and with progress.
 */
export function ArtworkSpecimen({
  artwork,
  color,
  label,
  enlarged = 144,
}: {
  readonly artwork: Artwork | null;
  readonly color: string;
  readonly label: string;
  readonly enlarged?: number;
}) {
  const t = useTranslations("workflow.artwork");
  if (!artwork) return <NoArtwork />;
  if (isLoaderArtwork(artwork)) {
    return <LoaderSpecimen artwork={artwork} color={color} label={label} />;
  }
  const { drawing } = artwork;
  const { width, height } = drawing;
  if (artwork.kind === "icon") {
    return (
      <div
        className={cx(
          CANVAS,
          "grid grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-6 sm:p-6",
        )}
      >
        <div
          className="justify-self-center bg-surface-raised p-3 outline-1 outline-border-subtle"
          role="img"
          aria-label={t("enlarged", { name: label })}
        >
          <div style={drawingStyle(drawing, color, enlarged)} className="max-sm:size-28!" />
        </div>
        <div className="grid gap-2">
          <span className="text-caption font-medium text-fg-muted">{t("actual")}</span>
          <ActualSizes artwork={artwork} color={color} label={label} />
          <span className={FIELD_HELP}>{t("area", { width, height })}</span>
        </div>
      </div>
    );
  }

  // Border or pattern: one unit about 160 px wide on screen, at most 120 px tall.
  const tile = Math.max(48, Math.round(Math.min(160, (120 * drawing.width) / drawing.height)));
  const isPattern = artwork.kind === "repeating-pattern";
  const repeats = isPattern ? 3 : 4;
  const rows = isPattern ? 2 : undefined;
  return (
    <div className={cx(CANVAS, "grid min-w-0 gap-5 p-4 sm:p-6")}>
      <figure className="m-0 grid gap-2">
        <figcaption className="text-caption font-medium text-fg-muted">
          {t("unit", { width, height })}
        </figcaption>
        <div
          className="w-fit max-w-full overflow-x-auto bg-surface-raised outline-1 outline-offset-0 outline-fg-muted outline-dashed"
          role="img"
          aria-label={t("unitLabel", { name: label })}
        >
          <div style={drawingStyle(drawing, color, tile)} />
        </div>
      </figure>
      <figure className="m-0 grid min-w-0 gap-2">
        <figcaption className="text-caption font-medium text-fg-muted">
          {isPattern ? t("joined", { columns: repeats, rows: 2 }) : t("side", { count: repeats })}
        </figcaption>
        <div className="max-w-full overflow-x-auto">
          <div
            className="bg-surface-raised"
            role="img"
            aria-label={
              isPattern
                ? t("joinedLabel", { name: label, columns: repeats, rows: 2 })
                : t("sideLabel", { name: label, count: repeats })
            }
            style={repeatStyle(drawing, color, tile, repeats, rows)}
          />
          <div className="flex" aria-hidden="true" style={{ width: tile * repeats }}>
            {Array.from({ length: repeats }, (_, i) => (
              <span
                key={i}
                className="h-2 border-l border-fg-muted last:border-r"
                style={{ width: tile }}
              />
            ))}
          </div>
        </div>
      </figure>
      <figure className="m-0 grid min-w-0 gap-2">
        <figcaption className="text-caption font-medium text-fg-muted">
          {isPattern ? t("actualPatternUnits") : t("actualUnits")}
        </figcaption>
        <div className="bg-surface-raised p-2">
          <ActualSizes artwork={artwork} color={color} label={label} />
        </div>
      </figure>
    </div>
  );
}

/**
 * The original file kept by the API as source evidence. It is downloaded
 * from the API, its checksum verified, and offered as a file; it is never
 * shown or inserted as markup.
 */
export function SourceEvidence({ source }: { readonly source: SourceFile }) {
  const t = useTranslations("workflow.source");
  const time = useTime();
  const [status, setStatus] = useState<"done" | "failed" | "mismatch" | ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    setStatus(null);
    let bytes: Uint8Array;
    try {
      bytes = await sourcesApi.download(source.sha256);
    } catch (error) {
      setStatus(isApiError(error) ? error : "failed");
      return;
    } finally {
      setBusy(false);
    }
    const actual = await sha256Hex(bytes);
    if (actual !== source.sha256) {
      setStatus("mismatch");
      return;
    }
    const url = URL.createObjectURL(
      new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/octet-stream" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = source.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus("done");
  }

  return (
    <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby="source-title">
      <h2 id="source-title" className="text-subheading">
        {t("title")}
      </h2>
      <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-small sm:grid-cols-[minmax(8rem,auto)_1fr] [&_dd]:m-0 [&_dd]:mb-2 sm:[&_dd]:mb-0 [&_dt]:text-fg-muted">
        <dt>{t("file")}</dt>
        <dd className="break-all">{source.fileName}</dd>
        <dt>{t("size")}</dt>
        <dd>
          {source.byteLength < 1024
            ? t("bytes", { size: source.byteLength })
            : t("kilobytes", { size: (source.byteLength / 1024).toFixed(1) })}
        </dd>
        <dt>SHA-256</dt>
        <dd className="font-mono text-caption break-all">{source.sha256}</dd>
        <dt>{t("viewBox")}</dt>
        <dd className="font-mono text-caption">{source.viewBox}</dd>
        <dt>{t("converter")}</dt>
        <dd className="font-mono text-caption">{source.converter}</dd>
        <dt>{t("imported")}</dt>
        <dd>{time(source.importedAt)}</dd>
      </dl>
      {source.notes.length > 0 ? (
        <div className="grid gap-1 text-small">
          <span className="text-fg-muted">{t("notes")}</span>
          <ul lang="en" className="m-0 grid gap-1 pl-5">
            {source.notes.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className={buttonClass("secondary", "compact")}
          onClick={() => void download()}
          disabled={busy}
        >
          {busy ? t("downloading") : t("download")}
        </button>
        <span className={FIELD_HELP}>{t("help")}</span>
      </div>
      {status ? (
        <p role="status" className={status === "done" ? STATUS_SUCCESS : STATUS_ERROR}>
          {typeof status === "string" ? t(status) : <ErrorText error={status} />}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Top of every workflow screen: which icon and revision, its status, and the
 * next step. `actions` holds what the current role can do.
 */
export function RevisionSummary({
  asset,
  revision,
  children,
}: {
  readonly asset: Pick<Application, "id" | "kind">;
  readonly revision: Pick<Revision, "number" | "fields"> & Progress;
  readonly children?: ReactNode;
}) {
  const t = useTranslations("workflow");
  return (
    <header className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <KindBadge kind={asset.kind} />
        <OriginBadge artwork={revision.fields.artwork} />
        <WorkflowStatusBadge of={revision} />
      </div>
      <h1 className="text-heading">
        <AssetName kind={asset.kind} nameEn={revision.fields.nameEn} />{" "}
        <span className="font-normal text-fg-muted">
          · {t("revision", { number: revision.number })}
        </span>
      </h1>
      <p className="font-mono text-caption text-fg-muted">{asset.id}</p>
      <p className="text-small">{t(`next.${nextStepKey(revision)}`)}</p>
      {children}
    </header>
  );
}

/** Compact decision history, newest first. Shows comments in full. */
export function RevisionHistory({
  events,
  revisionHref,
}: {
  readonly events: readonly HistoryEvent[];
  /** Link each entry to its revision, e.g. for reviewers. */
  readonly revisionHref?: (revision: number) => string;
}) {
  const t = useTranslations("workflow");
  const time = useTime();
  const visible = [...events].reverse().filter((event) => event.kind !== "saved");
  return (
    <details className={cx(CARD, "p-4 sm:p-5")}>
      <summary className="flex min-h-control cursor-pointer items-center text-subheading font-semibold">
        {t("history.title", { count: visible.length })}
      </summary>
      {visible.length === 0 ? (
        <p className="text-small text-fg-muted">{t("history.empty")}</p>
      ) : (
        <ol className="m-0 grid list-none gap-3 p-0">
          {visible.map((event, index) => (
            <li
              key={`${event.id}-${index}`}
              className="grid gap-1 border-l-2 border-border pl-3 text-small"
            >
              <span>
                <strong>{t(`event.${event.kind}`)}</strong> ·{" "}
                {revisionHref ? (
                  <Link href={revisionHref(event.revision)}>
                    {t("revision", { number: event.revision })}
                  </Link>
                ) : (
                  t("revision", { number: event.revision })
                )}
              </span>
              <span className="text-caption text-fg-muted">
                {t.rich(`history.by.${event.by.role}`, {
                  name: () => <code className="text-caption">{event.by.name}</code>,
                  time: time(event.at),
                })}
              </span>
              {event.comment ? (
                <blockquote className="m-0 rounded-control bg-fill px-3 py-2">
                  <OriginalText>{event.comment}</OriginalText>
                </blockquote>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

/** Reviewer feedback the designer must address, shown prominently. */
export function FeedbackCallout({
  event,
  revision,
  earlier = false,
}: {
  readonly event: HistoryEvent;
  /** The revision the feedback is about, for the reviewer's notes on its claims. */
  readonly revision?: Revision | undefined;
  /** The feedback was on the round before, and this revision answers it. */
  readonly earlier?: boolean;
}) {
  const t = useTranslations("workflow.feedback");
  const time = useTime();
  const from = event.by.role === "cultural-reviewer" ? "cultural-reviewer" : "reviewer";
  return (
    <section
      className="grid gap-2 rounded-panel border border-warning-border bg-warning-subtle px-5 py-4"
      aria-labelledby="feedback-title"
    >
      <h2 id="feedback-title" className="flex items-center gap-2 text-subheading text-warning-text">
        <span aria-hidden="true">!</span>{" "}
        {t(earlier ? "earlier" : from, { revision: event.revision })}
      </h2>
      <p className="text-body text-fg">
        <OriginalText>{event.comment ?? ""}</OriginalText>
      </p>
      {revision?.culturalReview?.claims.map(({ claim, decision, note }) =>
        decision === "accepted" ? null : (
          <p key={claim} className="text-small text-fg">
            {t.rich(`claim.${decision}`, {
              number: claim,
              strong: (chunks) => <strong>{chunks}</strong>,
              statement: () => (
                <OriginalText>
                  {revision.fields.culturalClaims[claim - 1]?.statement ?? ""}
                </OriginalText>
              ),
              note: () => <OriginalText>{note ?? ""}</OriginalText>,
            })}
          </p>
        ),
      )}
      <p className="text-caption text-fg-muted">{time(event.at)}</p>
    </section>
  );
}

/** Shown when the record changed after this screen loaded it. */
export function StaleNotice({
  message,
  onRefresh,
  unsavedWork = false,
}: {
  readonly message: ReactNode;
  readonly onRefresh: () => void;
  /** The screen holds input that loading the current version would replace. */
  readonly unsavedWork?: boolean;
}) {
  const t = useTranslations("workflow.stale");
  return (
    <div
      role="alert"
      className="grid gap-2 rounded-panel border border-warning-border bg-warning-subtle px-4 py-3 text-small"
    >
      <strong className="text-warning-text">{t("title")}</strong>
      <span>{message}</span>
      {unsavedWork ? <span>{t("unsaved")}</span> : null}
      <button
        type="button"
        className={buttonClass("secondary", "compact", "w-fit")}
        onClick={onRefresh}
      >
        {unsavedWork ? t("loadReplacing") : t("load")}
      </button>
    </div>
  );
}

/** Someone changed the record after this screen loaded it; `live` is the record now. */
export function ChangedElsewhere({
  live,
  then,
  ...notice
}: {
  readonly live: Application;
  /** What this screen was about to do. */
  readonly then: "editing" | "deciding" | "publishing";
  readonly onRefresh: () => void;
  readonly unsavedWork?: boolean;
}) {
  const t = useTranslations("workflow");
  const message = t(`stale.${then}`, {
    version: live.version,
    revision: live.currentRevision,
    status: t(statusKey(latestRevision(live))),
  });
  return <StaleNotice message={message} {...notice} />;
}

/** What a screen loads. Each has its own text in `workflow.{loading,failed,unavailable}`. */
export type Loaded = keyof Messages["workflow"]["loading"];

/** First load of a screen. */
export function LoadingState({ of }: { readonly of: Loaded }) {
  const t = useTranslations("workflow.loading");
  return (
    // As tall as a page: a short one keeps the scroll position of the page before, and moves the footer.
    <p className="min-h-[80svh] text-fg-muted" role="status" aria-busy="true">
      {t(of)}
    </p>
  );
}

/** The API could not answer. Never shown as an empty list. */
export function ServiceError({
  error,
  onRetry,
  of,
}: {
  readonly error: ApiError;
  readonly onRetry: () => void;
  readonly of: Loaded;
}) {
  const t = useTranslations("workflow");
  const errors = useTranslations("errors");
  const unreachable = error.code === "UNAVAILABLE";
  return (
    <div role="alert" className="grid justify-items-start gap-6 py-8">
      <MissingTile className="h-12 max-w-sm" />
      <div className="grid max-w-md justify-items-start gap-4">
        <h2 className="text-subheading">
          {unreachable ? t(`unavailable.${of}`) : t(`failed.${of}`)}
        </h2>
        <button type="button" className={buttonClass("primary")} onClick={onRetry}>
          {errors("retry")}
        </button>
        <details className="text-small text-fg-muted">
          <summary className="cursor-pointer">{errors("details")}</summary>
          <p className="pt-2">
            <ErrorText error={error} />
          </p>
          {unreachable ? (
            <p>
              {t.rich("unavailable.help", {
                url: API_BASE_URL,
                code: (chunks) => <code>{chunks}</code>,
              })}
            </p>
          ) : null}
        </details>
      </div>
    </div>
  );
}

/** "Refresh" control plus background-refresh state, for lists and records. */
export function RefreshControl({
  refreshing,
  refreshError,
  onRefresh,
}: {
  readonly refreshing: boolean;
  readonly refreshError: ApiError | null;
  readonly onRefresh: () => void;
}) {
  const t = useTranslations("workflow.refresh");
  return (
    <div className="flex flex-wrap items-center gap-3 text-small">
      <button
        type="button"
        className={buttonClass("ghost", "compact")}
        onClick={onRefresh}
        disabled={refreshing}
      >
        {refreshing ? t("running") : t("action")}
      </button>
      {refreshError ? (
        <span role="status" className={STATUS_ERROR}>
          {t.rich("failed", { error: () => <ErrorText error={refreshError} /> })}
        </span>
      ) : null}
    </div>
  );
}

/** Empty queue message with a next step. */
export function EmptyState({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="grid justify-items-start gap-6 py-8">
      <MissingTile className="h-12 max-w-sm" />
      <div className="grid max-w-sm justify-items-start gap-4 text-fg-muted">
        <h2 className="text-subheading text-fg">{title}</h2>
        {children}
      </div>
    </div>
  );
}
