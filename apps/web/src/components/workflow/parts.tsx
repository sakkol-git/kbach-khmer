"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { isHexColor, renderDrawing, type Drawing } from "kbach-khmer";
import { isApiError, sourcesApi, type ApiError } from "../../lib/api/client";
import { API_BASE_URL } from "../../lib/api/config";
import { TILE_EDGE, stageTheme } from "../../lib/artwork";
import { sha256Hex } from "../../lib/workflow/hash";
import {
  EVENT_LABEL,
  KIND_LABEL,
  ROLE_LABEL,
  statusText,
  nextActor,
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
  const style =
    of.status === "approved" && !of.culturallyApprovedAt
      ? STATUS_STYLE.submitted
      : STATUS_STYLE[of.status];
  return (
    <span className={badgeClass(style.tone)}>
      <span aria-hidden="true">{style.glyph}</span>
      {statusText(of)}
    </span>
  );
}

/** Where the artwork came from. Its review state is the status badge's job. */
export function OriginBadge({ artwork }: { readonly artwork: Artwork | null }) {
  if (artwork) {
    return <span className={badgeClass("neutral")}>Imported SVG</span>;
  }
  return <span className={badgeClass("neutral")}>No artwork yet</span>;
}

export function KindBadge({ kind }: { readonly kind: AssetKind }) {
  return <span className={badgeClass("neutral")}>{KIND_LABEL[kind]}</span>;
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Plain sentence: who acts next on a revision with this status. */
export function nextStepText(revision: Progress): string {
  const actor = nextActor(revision);
  switch (revision.status) {
    case "draft":
      return "Next: the designer finishes the draft and submits it for review.";
    case "submitted":
      return "Next: a reviewer requests changes or approves this revision.";
    case "changes-requested":
      return "Next: the designer addresses the feedback in a new revision.";
    case "approved":
      return actor === "publisher"
        ? "Next: a publisher publishes this revision. Until then it stays private."
        : "Next: a cultural reviewer records a decision. It cannot be published without one.";
    case "published":
      return "Public in the catalog. No action is waiting.";
    default:
      return actor ? `Next: ${ROLE_LABEL[actor]}.` : "No action is waiting.";
  }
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

function repeatStyle(drawing: Drawing, color: string, tileWidth: number, tiles: number | null) {
  const render = renderDrawing(drawing, {
    color: isHexColor(color) ? color : "#000000",
    width: tileWidth,
  });
  return {
    width: tiles === null ? "100%" : tileWidth * tiles,
    height: render.height,
    backgroundImage: render.dataUrl,
    backgroundSize: `${render.width}px ${render.height}px`,
    ...TILE_EDGE,
    backgroundRepeat: "repeat-x",
    backgroundPosition: "left top",
  };
}

function NoArtwork({ reason }: { readonly reason?: string }) {
  return (
    <div
      className={cx(
        CANVAS,
        "grid min-h-44 place-items-center gap-2 p-6 text-center text-small text-fg-muted",
      )}
    >
      <MissingTile className="h-8 max-w-sm" />
      <span>{reason ?? "No artwork yet. Import an SVG file to see the preview."}</span>
    </div>
  );
}

/**
 * A list row's artwork, drawn like the catalog's: an icon whole, a border as a
 * strip of repeats. Decorative, because the row names the asset beside it.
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
  const style =
    kind === "icon"
      ? drawingStyle(drawing, color, 40)
      : { ...repeatStyle(drawing, color, 48, null), backgroundPosition: "center top" };
  return (
    <div
      aria-hidden="true"
      data-theme={stageTheme(isHexColor(color) ? color : "#000000")}
      className={cx(
        CANVAS,
        "art-theme grid size-16 flex-none grid-cols-[minmax(0,1fr)] content-center overflow-hidden rounded-panel",
        kind === "icon" && "justify-items-center",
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
  const name = row.nameEn || `Untitled ${KIND_LABEL[row.kind].toLowerCase()}`;
  return (
    <li className={cx(CARD, "flex flex-wrap items-center gap-4 p-4 sm:p-5")}>
      <ArtworkThumb kind={row.kind} drawing={row.drawing} color={row.color} />
      <div className="grid min-w-0 flex-1 gap-1">
        <Heading className="text-subheading">
          {name} <span className="font-normal text-fg-muted">· revision {row.revision}</span>
        </Heading>
        <div className="flex flex-wrap items-center gap-2 text-caption text-fg-muted">
          <span className="font-mono">{row.id}</span>
          <span>{KIND_LABEL[row.kind]}</span>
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

/** Artwork at the sizes it is used at: an icon at 16 to 48 px, a border at 48 and 24 px per unit. */
export function ActualSizes({
  kind,
  drawing,
  color,
  label,
}: {
  readonly kind: AssetKind;
  readonly drawing: Drawing;
  readonly color: string;
  readonly label: string;
}) {
  if (kind === "horizontal-border") {
    return (
      <div className="grid gap-3" role="img" aria-label={`${label} repeated at actual size`}>
        <div style={repeatStyle(drawing, color, 48, null)} />
        <div style={repeatStyle(drawing, color, 24, null)} />
      </div>
    );
  }
  return (
    <ul className="m-0 flex list-none items-end gap-4 p-0" aria-label={`${label} at actual size`}>
      {SPECIMEN_SIZES.map((size) => (
        <li key={size} className="grid justify-items-center gap-1">
          <div
            style={drawingStyle(drawing, color, size)}
            role="img"
            aria-label={`${size} pixels`}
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
 * side (enlarged and at actual size) so the seam can be inspected.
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
  if (!artwork) return <NoArtwork />;
  const { drawing } = artwork;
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
          aria-label={`${label}, enlarged`}
        >
          <div style={drawingStyle(drawing, color, enlarged)} className="max-sm:size-28!" />
        </div>
        <div className="grid gap-2">
          <span className="text-caption font-medium text-fg-muted">Actual size</span>
          <ActualSizes kind="icon" drawing={drawing} color={color} label={label} />
          <span className={FIELD_HELP}>
            Drawing area {drawing.width} × {drawing.height}
          </span>
        </div>
      </div>
    );
  }

  // Horizontal border: one unit about 160 px wide on screen, at most 120 px tall.
  const tile = Math.max(48, Math.round(Math.min(160, (120 * drawing.width) / drawing.height)));
  const repeats = 4;
  return (
    <div className={cx(CANVAS, "grid min-w-0 gap-5 p-4 sm:p-6")}>
      <figure className="m-0 grid gap-2">
        <figcaption className="text-caption font-medium text-fg-muted">
          One repeat unit ({drawing.width} × {drawing.height}), edges dashed
        </figcaption>
        <div
          className="w-fit max-w-full overflow-x-auto bg-surface-raised outline-1 outline-offset-0 outline-fg-muted outline-dashed"
          role="img"
          aria-label={`${label}, one repeat unit enlarged`}
        >
          <div style={drawingStyle(drawing, color, tile)} />
        </div>
      </figure>
      <figure className="m-0 grid min-w-0 gap-2">
        <figcaption className="text-caption font-medium text-fg-muted">
          {repeats} units side by side: check that the seams join as intended
        </figcaption>
        <div className="max-w-full overflow-x-auto">
          <div
            className="bg-surface-raised"
            role="img"
            aria-label={`${label}, ${repeats} repeat units side by side`}
            style={repeatStyle(drawing, color, tile, repeats)}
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
          Actual size: 48 px per unit and 24 px per unit
        </figcaption>
        <div className="bg-surface-raised p-2">
          <ActualSizes kind="horizontal-border" drawing={drawing} color={color} label={label} />
        </div>
      </figure>
    </div>
  );
}

function formatBytes(bytes: number): string {
  return bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * The original file kept by the API as source evidence. It is downloaded
 * from the API, its checksum verified, and offered as a file; it is never
 * shown or inserted as markup.
 */
export function SourceEvidence({ source }: { readonly source: SourceFile }) {
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    setStatus(null);
    let bytes: Uint8Array;
    try {
      bytes = await sourcesApi.download(source.sha256);
    } catch (error) {
      setStatus({
        ok: false,
        text: isApiError(error) ? error.message : "The original file could not be downloaded.",
      });
      return;
    } finally {
      setBusy(false);
    }
    const actual = await sha256Hex(bytes);
    if (actual !== source.sha256) {
      setStatus({
        ok: false,
        text: "The stored file does not match its checksum, so it was not downloaded.",
      });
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
    setStatus({ ok: true, text: "✓ Checksum verified. Original file downloaded." });
  }

  return (
    <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby="source-title">
      <h2 id="source-title" className="text-subheading">
        Source file (evidence)
      </h2>
      <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-small sm:grid-cols-[minmax(8rem,auto)_1fr] [&_dd]:m-0 [&_dd]:mb-2 sm:[&_dd]:mb-0 [&_dt]:text-fg-muted">
        <dt>File</dt>
        <dd className="break-all">{source.fileName}</dd>
        <dt>Size</dt>
        <dd>{formatBytes(source.byteLength)}</dd>
        <dt>SHA-256</dt>
        <dd className="font-mono text-caption break-all">{source.sha256}</dd>
        <dt>File viewBox</dt>
        <dd className="font-mono text-caption">{source.viewBox}</dd>
        <dt>Converted by</dt>
        <dd className="font-mono text-caption">{source.converter}</dd>
        <dt>Imported</dt>
        <dd>{formatTime(source.importedAt)}</dd>
      </dl>
      {source.notes.length > 0 ? (
        <div className="grid gap-1 text-small">
          <span className="text-fg-muted">Conversion notes</span>
          <ul className="m-0 grid gap-1 pl-5">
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
          {busy ? "Downloading…" : "Download original file"}
        </button>
        <span className={FIELD_HELP}>
          Downloaded, never displayed: the preview is drawn from the converted geometry.
        </span>
      </div>
      {status ? (
        <p role="status" className={status.ok ? STATUS_SUCCESS : STATUS_ERROR}>
          {status.text}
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
  title,
  children,
}: {
  readonly asset: Pick<Application, "id" | "kind">;
  readonly revision: Pick<Revision, "number" | "fields"> & Progress;
  readonly title?: string;
  readonly children?: ReactNode;
}) {
  return (
    <header className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <KindBadge kind={asset.kind} />
        <OriginBadge artwork={revision.fields.artwork} />
        <WorkflowStatusBadge of={revision} />
      </div>
      <h1 className="text-heading">
        {title ?? (revision.fields.nameEn || `Untitled ${KIND_LABEL[asset.kind].toLowerCase()}`)}{" "}
        <span className="font-normal text-fg-muted">· revision {revision.number}</span>
      </h1>
      <p className="font-mono text-caption text-fg-muted">{asset.id}</p>
      <p className="text-small">{nextStepText(revision)}</p>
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
  const visible = [...events].reverse().filter((event) => event.kind !== "saved");
  return (
    <details className={cx(CARD, "p-4 sm:p-5")}>
      <summary className="flex min-h-control cursor-pointer items-center text-subheading font-semibold">
        Revision history ({visible.length})
      </summary>
      {visible.length === 0 ? (
        <p className="text-small text-fg-muted">Nothing recorded yet.</p>
      ) : (
        <ol className="m-0 grid list-none gap-3 p-0">
          {visible.map((event, index) => (
            <li
              key={`${event.id}-${index}`}
              className="grid gap-1 border-l-2 border-border pl-3 text-small"
            >
              <span>
                <strong>{EVENT_LABEL[event.kind]}</strong> ·{" "}
                {revisionHref ? (
                  <Link href={revisionHref(event.revision)}>revision {event.revision}</Link>
                ) : (
                  <>revision {event.revision}</>
                )}
              </span>
              <span className="text-caption text-fg-muted">
                {ROLE_LABEL[event.by.role]} step · recorded as{" "}
                <code className="text-caption">{event.by.name}</code> · {formatTime(event.at)}
              </span>
              {event.comment ? (
                <blockquote className="m-0 rounded-control bg-fill px-3 py-2 whitespace-pre-wrap">
                  {event.comment}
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
  heading = `${ROLE_LABEL[event.by.role]} feedback`,
}: {
  readonly event: HistoryEvent;
  /** The revision the feedback is about, for the reviewer's notes on its claims. */
  readonly revision?: Revision | undefined;
  readonly heading?: string;
}) {
  return (
    <section
      className="grid gap-2 rounded-panel border border-warning-border bg-warning-subtle px-5 py-4"
      aria-labelledby="feedback-title"
    >
      <h2 id="feedback-title" className="flex items-center gap-2 text-subheading text-warning-text">
        <span aria-hidden="true">!</span> {heading} on revision {event.revision}
      </h2>
      <p className="text-body whitespace-pre-wrap text-fg">{event.comment}</p>
      {revision?.culturalReview?.claims
        .filter(({ decision }) => decision !== "accepted")
        .map(({ claim, decision, note }) => (
          <p key={claim} className="text-small whitespace-pre-wrap text-fg">
            <strong>
              Claim {claim} {decision}
            </strong>{" "}
            (“{revision.fields.culturalClaims[claim - 1]?.statement}”): {note}
          </p>
        ))}
      <p className="text-caption text-fg-muted">{formatTime(event.at)}</p>
    </section>
  );
}

/** Shown when the record changed after this screen loaded it. */
export function StaleNotice({
  message,
  onRefresh,
  unsavedWork = false,
}: {
  readonly message: string;
  readonly onRefresh: () => void;
  /** The screen holds input that loading the current version would replace. */
  readonly unsavedWork?: boolean;
}) {
  return (
    <div
      role="alert"
      className="grid gap-2 rounded-panel border border-warning-border bg-warning-subtle px-4 py-3 text-small"
    >
      <strong className="text-warning-text">This submission changed</strong>
      <span>{message}</span>
      {unsavedWork ? (
        <span>
          Your edits are still in the form and a copy is kept in this browser. Copy anything you
          need before loading the current version, which replaces them.
        </span>
      ) : null}
      <button
        type="button"
        className={buttonClass("secondary", "compact", "w-fit")}
        onClick={onRefresh}
      >
        {unsavedWork
          ? "Load the current version (replaces your edits)"
          : "Load the current version"}
      </button>
    </div>
  );
}

/** First load of a screen. */
export function LoadingState({ label = "Loading…" }: { readonly label?: string }) {
  return (
    <p className="text-fg-muted" role="status" aria-busy="true">
      {label}
    </p>
  );
}

/** The API could not answer. Never shown as an empty list. */
export function ServiceError({
  error,
  onRetry,
  what = "this page",
}: {
  readonly error: ApiError;
  readonly onRetry: () => void;
  readonly what?: string;
}) {
  const unreachable = error.code === "UNAVAILABLE";
  return (
    <div role="alert" className="grid justify-items-start gap-6 py-8">
      <MissingTile className="h-12 max-w-sm" />
      <div className="grid max-w-md justify-items-start gap-4">
        <h2 className="text-subheading">
          {unreachable
            ? `The API is unavailable, so ${what} cannot be shown`
            : `Could not load ${what}`}
        </h2>
        <button type="button" className={buttonClass("primary")} onClick={onRetry}>
          Try again
        </button>
        <details className="text-small text-fg-muted">
          <summary className="cursor-pointer">Technical details</summary>
          <p className="pt-2">{error.message}</p>
          {unreachable ? (
            <p>
              Expected at <code>{API_BASE_URL}</code>. Start it (see apps/api/README.md), then try
              again. Nothing is shown from this browser&apos;s storage instead.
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
  return (
    <div className="flex flex-wrap items-center gap-3 text-small">
      <button
        type="button"
        className={buttonClass("ghost", "compact")}
        onClick={onRefresh}
        disabled={refreshing}
      >
        {refreshing ? "Refreshing…" : "Refresh"}
      </button>
      {refreshError ? (
        <span role="status" className={STATUS_ERROR}>
          Could not check for updates: {refreshError.message} Showing what was loaded before.
        </span>
      ) : null}
    </div>
  );
}

/** Previous/next paging for server-paginated lists. `page` counts from 0. */
export function Pager({
  page,
  totalPages,
  totalItems,
  noun,
  onPage,
}: {
  readonly page: number;
  readonly totalPages: number;
  readonly totalItems: number;
  readonly noun: [string, string];
  readonly onPage: (page: number) => void;
}) {
  return (
    <nav className="flex flex-wrap items-center gap-3 text-small" aria-label="Pages">
      <span className="text-fg-muted">
        {totalItems} {totalItems === 1 ? noun[0] : noun[1]}
        {totalPages > 1 ? ` · page ${page + 1} of ${totalPages}` : ""}
      </span>
      {totalPages > 1 ? (
        <span className="flex gap-2">
          <button
            type="button"
            className={buttonClass("secondary", "compact")}
            disabled={page <= 0}
            onClick={() => onPage(page - 1)}
          >
            Previous page
          </button>
          <button
            type="button"
            className={buttonClass("secondary", "compact")}
            disabled={page + 1 >= totalPages}
            onClick={() => onPage(page + 1)}
          >
            Next page
          </button>
        </span>
      ) : null}
    </nav>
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
