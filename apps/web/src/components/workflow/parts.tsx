"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { renderIcon, type IconAsset } from "kbach-khmer";
import {
  EVENT_LABEL,
  ROLES,
  STATUS_LABEL,
  nextActor,
  previewAsset,
  type HistoryEvent,
  type Revision,
  type RevisionStatus,
  type Role,
  type WorkflowAsset,
} from "../../lib/workflow/model";
import { setRole, useRole } from "../../lib/workflow/store";
import { CANVAS, CARD, badgeClass, buttonClass, cx } from "../ui";

export const ROLE_LABEL: Record<Role, string> = Object.fromEntries(
  ROLES.map((role) => [role.id, role.label]),
) as Record<Role, string>;

/** A glyph plus text for each status, so status never depends on color alone. */
const STATUS_STYLE: Record<
  RevisionStatus,
  { tone: Parameters<typeof badgeClass>[0]; glyph: string }
> = {
  draft: { tone: "neutral", glyph: "✎" },
  submitted: { tone: "accent", glyph: "◷" },
  "changes-requested": { tone: "warning", glyph: "!" },
  approved: { tone: "accent", glyph: "✓" },
  published: { tone: "success", glyph: "●" },
  superseded: { tone: "neutral", glyph: "○" },
};

export function WorkflowStatusBadge({ status }: { readonly status: RevisionStatus }) {
  const style = STATUS_STYLE[status];
  return (
    <span className={badgeClass(style.tone)}>
      <span aria-hidden="true">{style.glyph}</span>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function DemoContentBadge() {
  return <span className={badgeClass("warning")}>Demonstration content</span>;
}

export function formatTime(iso: string | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Plain sentence: who acts next on a revision with this status. */
export function nextStepText(status: RevisionStatus): string {
  const actor = nextActor(status);
  switch (status) {
    case "draft":
      return "Next: the designer finishes the draft and submits it for review.";
    case "submitted":
      return "Next: a reviewer requests changes or approves this revision.";
    case "changes-requested":
      return "Next: the designer addresses the feedback in a new revision.";
    case "approved":
      return "Next: a publisher publishes this revision. Until then it stays private.";
    case "published":
      return "Public in the catalog. No action is waiting.";
    default:
      return actor ? `Next: ${ROLE_LABEL[actor]}.` : "No action is waiting.";
  }
}

const SPECIMEN_SIZES = [16, 24, 32, 48] as const;

function iconBackground(asset: IconAsset, size: number) {
  const render = renderIcon(asset, { size });
  return {
    width: size,
    height: size,
    backgroundImage: render.dataUrl,
    backgroundSize: "100% 100%",
    backgroundRepeat: "no-repeat",
  };
}

/** The artwork enlarged and at 16–48 px actual size, or why it cannot be drawn yet. */
export function IconSpecimen({
  asset,
  revision,
  enlarged = 144,
  label,
}: {
  readonly asset: WorkflowAsset | { id: string };
  readonly revision: Pick<Revision, "number" | "fields">;
  readonly enlarged?: number;
  readonly label: string;
}) {
  const preview = previewAsset(asset.id, revision.number, revision.fields);
  if ("error" in preview) {
    return (
      <div
        className={cx(
          CANVAS,
          "grid min-h-44 place-items-center gap-2 p-6 text-center text-sm text-fg-muted",
        )}
      >
        <span aria-hidden="true" className="text-2xl">
          ◇
        </span>
        <span>No artwork to show yet. {preview.error}</span>
      </div>
    );
  }
  const icon = preview.asset;
  return (
    <div
      className={cx(
        CANVAS,
        "grid grid-cols-[minmax(0,1fr)] gap-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-6 sm:p-6",
      )}
    >
      <div
        className="justify-self-center rounded-md bg-surface-raised p-3 outline-1 outline-border-subtle"
        role="img"
        aria-label={`${label}, enlarged`}
      >
        <div style={iconBackground(icon, enlarged)} className="max-sm:size-28!" />
      </div>
      <div className="grid gap-2">
        <span className="text-xs font-semibold text-fg-muted">Actual size</span>
        <ul
          className="m-0 flex list-none items-end gap-4 p-0"
          aria-label={`${label} at actual size`}
        >
          {SPECIMEN_SIZES.map((size) => (
            <li key={size} className="grid justify-items-center gap-1">
              <div style={iconBackground(icon, size)} role="img" aria-label={`${size} pixels`} />
              <span className="font-mono text-xs text-fg-muted" aria-hidden="true">
                {size}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Small thumbnail for queue rows. Decorative: the row names the icon. */
export function IconThumb({
  asset,
  revision,
}: {
  readonly asset: WorkflowAsset;
  readonly revision: Revision;
}) {
  const preview = previewAsset(asset.id, revision.number, revision.fields);
  return (
    <div
      className={cx(CANVAS, "grid size-14 flex-none place-items-center rounded-md")}
      aria-hidden="true"
    >
      {"asset" in preview ? (
        <div style={iconBackground(preview.asset, 32)} />
      ) : (
        <span className="text-fg-muted">◇</span>
      )}
    </div>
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
  readonly asset: Pick<WorkflowAsset, "id">;
  readonly revision: Pick<Revision, "number" | "status" | "fields">;
  readonly title?: string;
  readonly children?: ReactNode;
}) {
  return (
    <header className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <DemoContentBadge />
        <WorkflowStatusBadge status={revision.status} />
      </div>
      <h1 className="text-3xl">
        {title ?? (revision.fields.nameEn || "Untitled icon")}{" "}
        <span className="font-normal text-fg-muted">· revision {revision.number}</span>
      </h1>
      <p className="font-mono text-xs text-fg-muted">{asset.id}</p>
      <p className="text-sm">{nextStepText(revision.status)}</p>
      {children}
    </header>
  );
}

/** Compact decision history, newest first. Shows comments in full. */
export function RevisionHistory({ events }: { readonly events: readonly HistoryEvent[] }) {
  const visible = [...events].reverse().filter((event) => event.kind !== "saved");
  return (
    <section className={cx(CARD, "grid gap-3 p-4 sm:p-5")} aria-labelledby="history-title">
      <h2 id="history-title" className="text-lg">
        Revision history
      </h2>
      {visible.length === 0 ? (
        <p className="text-sm text-fg-muted">Nothing recorded yet.</p>
      ) : (
        <ol className="m-0 grid list-none gap-3 p-0">
          {visible.map((event, index) => (
            <li
              key={`${event.at}-${event.kind}-${index}`}
              className="grid gap-1 border-l-2 border-border pl-3 text-sm"
            >
              <span>
                <strong>{EVENT_LABEL[event.kind]}</strong> · revision {event.revision}
              </span>
              <span className="text-xs text-fg-muted">
                {event.by.name} ({ROLE_LABEL[event.by.role]}) · {formatTime(event.at)}
              </span>
              {event.comment ? (
                <blockquote className="m-0 rounded-md bg-fill px-3 py-2 whitespace-pre-wrap">
                  {event.comment}
                </blockquote>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** Reviewer feedback the designer must address, shown prominently. */
export function FeedbackCallout({
  event,
  heading = "Reviewer feedback",
}: {
  readonly event: HistoryEvent;
  readonly heading?: string;
}) {
  return (
    <section
      className="grid gap-2 rounded-lg border-2 border-warning-border bg-warning-subtle px-5 py-4"
      aria-labelledby="feedback-title"
    >
      <h2 id="feedback-title" className="flex items-center gap-2 text-lg text-warning-text">
        <span aria-hidden="true">!</span> {heading} on revision {event.revision}
      </h2>
      <p className="text-base whitespace-pre-wrap text-fg">{event.comment}</p>
      <p className="text-xs text-fg-muted">
        {event.by.name} · {formatTime(event.at)}
      </p>
    </section>
  );
}

/** Shown when the record changed after this screen loaded it. */
export function StaleNotice({
  message,
  onRefresh,
}: {
  readonly message: string;
  readonly onRefresh: () => void;
}) {
  return (
    <div
      role="alert"
      className="grid gap-2 rounded-lg border border-warning-border bg-warning-subtle px-4 py-3 text-sm"
    >
      <strong className="text-warning-text">This submission changed</strong>
      <span>{message}</span>
      <button type="button" className={buttonClass("secondary", "sm", "w-fit")} onClick={onRefresh}>
        Refresh to the current version
      </button>
    </div>
  );
}

/** Asks to switch role when the screen belongs to another role. */
export function RoleGate({
  role,
  children,
}: {
  readonly role: Role;
  readonly children: ReactNode;
}) {
  const current = useRole();
  if (current === role) return <>{children}</>;
  return (
    <div className={cx(CARD, "grid max-w-lg gap-3 p-6")}>
      <h1 className="text-2xl">This screen is for the {ROLE_LABEL[role]}</h1>
      <p className="text-fg-muted">
        You are acting as {ROLE_LABEL[current]}. In this local demonstration you can switch roles;
        the real API will check permissions on the server.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={buttonClass("primary")} onClick={() => setRole(role)}>
          Act as {ROLE_LABEL[role]}
        </button>
        <Link href="/studio" className={buttonClass("secondary")}>
          Studio overview
        </Link>
      </div>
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
    <div className={cx(CARD, "grid justify-items-center gap-3 px-6 py-14 text-center")}>
      <span aria-hidden="true" className="text-2xl text-fg-muted">
        ◇
      </span>
      <h2 className="text-xl">{title}</h2>
      <div className="grid max-w-md justify-items-center gap-3 text-fg-muted">{children}</div>
    </div>
  );
}
