"use client";

import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import { LEAD, buttonClass } from "../../components/ui";
import {
  EmptyState,
  LoadingState,
  RefreshControl,
  ServiceError,
  WorkRow,
  formatTime,
} from "../../components/workflow/parts";
import { useStudio } from "../../components/workflow/StudioGate";
import { applicationsApi } from "../../lib/api/client";
import type { ApplicationSummary, Page, WorkflowRole } from "../../lib/workflow/model";
import { LEGACY_DEMO_KEY, legacyDemoRecordCount } from "../../lib/workflow/recovery";
import { canManageTeam, visibleViews } from "../../lib/workflow/studio";
import { useResource } from "../../lib/workflow/useApi";

/** Rows shown per group. The rest are one click away. */
const SHOWN = 5;

interface Group {
  readonly id: string;
  readonly role: WorkflowRole;
  readonly title: string;
  readonly allHref: string;
  readonly load: (signal: AbortSignal) => Promise<Page<ApplicationSummary>>;
  readonly href: (row: ApplicationSummary) => string;
  readonly action: string;
  readonly note: (row: ApplicationSummary) => ReactNode;
}

const FIRST = { page: 0, size: SHOWN };
const designerHref = (row: ApplicationSummary) => `/studio/designer/${row.id}`;

/** What waits for someone, most pressing first: other people wait for the earlier groups. */
const GROUPS: readonly Group[] = [
  {
    id: "changes",
    role: "designer",
    title: "Changes requested",
    allHref: "/studio/designer",
    load: (signal) => applicationsApi.list({ ...FIRST, status: "changes-requested" }, signal),
    href: designerHref,
    action: "Address feedback",
    note: (row) => <span>Updated {formatTime(row.updatedAt)}</span>,
  },
  {
    id: "review",
    role: "reviewer",
    title: "Waiting for review",
    allHref: "/studio/review",
    load: (signal) => applicationsApi.reviewQueue(FIRST, signal),
    href: (row) => `/studio/review/${row.id}/${row.revision}`,
    action: "Review",
    note: (row) => <span>Submitted {formatTime(row.submittedAt)}</span>,
  },
  {
    id: "cultural-review",
    role: "cultural-reviewer",
    title: "Waiting for cultural review",
    allHref: "/studio/cultural-review",
    load: (signal) => applicationsApi.culturalQueue(FIRST, signal),
    href: (row) => `/studio/cultural-review/${row.id}`,
    action: "Review",
    note: (row) => <span>Technically approved {formatTime(row.decidedAt)}</span>,
  },
  {
    id: "publish",
    role: "publisher",
    title: "Ready to publish",
    allHref: "/studio/publish",
    load: (signal) => applicationsApi.publishQueue(FIRST, signal),
    href: (row) => `/studio/publish/${row.id}`,
    action: "Preview and publish",
    note: (row) => <span>Culturally approved {formatTime(row.culturallyApprovedAt)}</span>,
  },
  {
    id: "drafts",
    role: "designer",
    title: "Drafts",
    allHref: "/studio/designer",
    load: (signal) => applicationsApi.list({ ...FIRST, status: "draft" }, signal),
    href: designerHref,
    action: "Continue draft",
    note: (row) => <span>Updated {formatTime(row.updatedAt)}</span>,
  },
];

const noSubscription = () => () => undefined;

/** Opens on the work that needs this person, not on a menu. */
export function StudioHome() {
  const session = useStudio();
  const roles = visibleViews(session).map(({ id }) => id);
  const groups = GROUPS.filter(({ role }) => roles.includes(role));
  const work = useResource("work", (signal) =>
    Promise.all(groups.map(async (group) => ({ group, page: await group.load(signal) }))),
  );
  const legacy = useSyncExternalStore(noSubscription, legacyDemoRecordCount, () => 0);
  const waiting =
    work.status === "ready" ? work.data.filter(({ page }) => page.totalItems > 0) : [];

  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-2">
          <h1 className="text-heading">
            {groups.length > 0 ? "What needs you" : "Contributor Studio"}
          </h1>
          {groups.length === 0 ? (
            <p className={LEAD}>
              {canManageTeam(session)
                ? "Manage who can design, review and publish."
                : "Your account has no workspace yet. Ask a Studio administrator for access."}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {work.status === "ready" && groups.length > 0 ? (
            <RefreshControl
              refreshing={work.refreshing}
              refreshError={work.refreshError}
              onRefresh={work.refresh}
            />
          ) : null}
          {roles.includes("designer") ? (
            <Link href="/studio/designer/new" className={buttonClass("primary")}>
              Upload artwork
            </Link>
          ) : null}
          {groups.length === 0 && canManageTeam(session) ? (
            <Link href="/studio/team" className={buttonClass("primary")}>
              Manage team
            </Link>
          ) : null}
        </div>
      </header>

      {groups.length === 0 ? null : work.status === "loading" ? (
        <LoadingState label="Loading your work…" />
      ) : work.status === "error" ? (
        <ServiceError error={work.error} onRetry={work.refresh} what="your work" />
      ) : waiting.length === 0 ? (
        <EmptyState title="Nothing needs you right now">
          <p>New submissions and decisions appear here.</p>
          <Link href="/catalog" className={buttonClass("secondary")}>
            Browse the catalog
          </Link>
        </EmptyState>
      ) : (
        waiting.map(({ group, page }) => (
          <section key={group.id} className="grid gap-3" aria-labelledby={`work-${group.id}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id={`work-${group.id}`} className="text-subheading">
                {group.title} <span className="font-normal text-fg-muted">{page.totalItems}</span>
              </h2>
              {page.totalItems > SHOWN ? (
                <Link href={group.allHref} className="text-small">
                  View all
                </Link>
              ) : null}
            </div>
            <ul className="m-0 grid list-none gap-3 p-0">
              {page.items.map((row) => (
                <WorkRow
                  key={row.id}
                  heading="h3"
                  row={row}
                  href={group.href(row)}
                  action={group.action}
                  note={group.note(row)}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      {session.mode === "local" && legacy > 0 ? (
        <section className="grid max-w-md gap-2 text-small" aria-labelledby="legacy-title">
          <h2 id="legacy-title" className="text-subheading">
            Records from the earlier local simulation
          </h2>
          <p className="text-fg-muted">
            This browser still holds {legacy} {legacy === 1 ? "record" : "records"} from the earlier
            browser-only simulation (storage key <code>{LEGACY_DEMO_KEY}</code>). They are kept
            unchanged, are not shown in the studio and are never sent to the API. To use one, import
            its artwork again as a new submission.
          </p>
        </section>
      ) : null}
    </div>
  );
}
