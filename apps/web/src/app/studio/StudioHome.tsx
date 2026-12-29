"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CARD, LEAD, buttonClass, cx } from "../../components/ui";
import { RefreshControl, ServiceError } from "../../components/workflow/parts";
import { useStudio } from "../../components/workflow/StudioGate";
import { canManageTeam, visibleViews } from "../../lib/workflow/studio";
import { applicationsApi } from "../../lib/api/client";
import { listPublicAssets } from "../../lib/api/public";
import type { WorkflowRole } from "../../lib/workflow/model";
import { LEGACY_DEMO_KEY, legacyDemoRecordCount } from "../../lib/workflow/recovery";
import { useResource } from "../../lib/workflow/useApi";

const ACTION: Record<WorkflowRole, string> = {
  designer: "View submissions",
  reviewer: "Open the review queue",
  "cultural-reviewer": "Open the cultural review queue",
  publisher: "Open the publish queue",
};

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

const noSubscription = () => () => undefined;

export function StudioHome() {
  const session = useStudio();
  const views = visibleViews(session);
  const counts = useResource("counts", async (signal) => {
    const one = { page: 0, size: 1 };
    const totals: Partial<Record<WorkflowRole, string>> = {};
    await Promise.all(
      views.map(async ({ id }) => {
        if (id === "designer") {
          const list = await applicationsApi.list(one, signal);
          totals.designer = plural(list.totalItems, "submission", "submissions");
        } else if (id === "reviewer") {
          const queue = await applicationsApi.reviewQueue(one, signal);
          totals.reviewer = `${queue.totalItems} awaiting review`;
        } else if (id === "cultural-reviewer") {
          const queue = await applicationsApi.culturalQueue(one, signal);
          totals[id] = `${queue.totalItems} awaiting cultural review`;
        } else {
          const [queue, published] = await Promise.all([
            applicationsApi.publishQueue(one, signal),
            listPublicAssets(one, signal),
          ]);
          totals.publisher = `${queue.totalItems} ready to publish · ${plural(published.totalItems, "asset", "assets")} published`;
        }
      }),
    );
    return totals;
  });
  const legacy = useSyncExternalStore(noSubscription, legacyDemoRecordCount, () => 0);

  return (
    <div className="grid gap-8">
      <header className="max-w-2xl grid gap-3">
        <h1>Contributor Studio</h1>
        <p className={LEAD}>
          {session.member
            ? "Choose a workspace to get started."
            : "Upload an icon or border, review a revision, or publish approved artwork to the catalog."}
        </p>
      </header>

      {views.length === 0 ? null : counts.status === "error" ? (
        <ServiceError error={counts.error} onRetry={counts.refresh} what="the workflow totals" />
      ) : counts.status === "ready" ? (
        <RefreshControl
          refreshing={counts.refreshing}
          refreshError={counts.refreshError}
          onRefresh={counts.refresh}
        />
      ) : (
        <div aria-hidden="true" className="h-8 w-24 animate-pulse rounded-md bg-fill" />
      )}

      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4 p-0">
        {views.map((view) => (
          <li key={view.id} className={cx(CARD, "grid content-start gap-3 p-5")}>
            <h2 className="text-lg">{view.label}</h2>
            <p className="text-sm text-fg-muted">{view.description}</p>
            <p className="text-sm" aria-live="polite">
              {counts.status === "ready"
                ? counts.data[view.id]
                : counts.status === "loading"
                  ? "Loading…"
                  : "Unavailable"}
            </p>
            <Link href={view.href} className={buttonClass("primary", "md", "w-fit")}>
              {ACTION[view.id]}
            </Link>
          </li>
        ))}
        {canManageTeam(session) && (
          <li className={cx(CARD, "grid content-start gap-3 p-5")}>
            <h2 className="text-lg">Team access</h2>
            <p className="text-sm text-fg-muted">Manage Studio memberships, roles and access.</p>
            <Link href="/studio/team" className={buttonClass("primary", "md", "w-fit")}>
              Manage team
            </Link>
          </li>
        )}
      </ul>

      {session.mode === "local" && legacy > 0 ? (
        <section className="max-w-2xl grid gap-2 text-sm" aria-labelledby="legacy-title">
          <h2 id="legacy-title" className="text-lg">
            Records from the earlier local simulation
          </h2>
          <p className="text-fg-muted">
            This browser still holds {plural(legacy, "record", "records")} from the earlier
            browser-only simulation (storage key <code>{LEGACY_DEMO_KEY}</code>). They are kept
            unchanged, are not shown in the studio and are never sent to the API. To use one, import
            its artwork again as a new submission.
          </p>
        </section>
      ) : null}
    </div>
  );
}
