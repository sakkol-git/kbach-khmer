"use client";

import Link from "next/link";
import { useState } from "react";
import { CARD, LEAD, NOTICE, buttonClass, cx } from "../../components/ui";
import {
  ROLES,
  publicRevisions,
  publishQueue,
  releaseQueue,
  reviewQueue,
  type Role,
} from "../../lib/workflow/model";
import {
  resetDemo,
  setRole,
  useHydrated,
  useRole,
  useWorkflowState,
} from "../../lib/workflow/store";

const ROLE_LINKS: Record<Role, { href: string; action: string }> = {
  designer: { href: "/studio/designer", action: "Open my submissions" },
  reviewer: { href: "/studio/review", action: "Open the review queue" },
  publisher: { href: "/studio/publish", action: "Open the publish queue" },
  visitor: { href: "/catalog", action: "Open the public catalog" },
};

export function StudioHome() {
  const state = useWorkflowState();
  const role = useRole();
  const hydrated = useHydrated();
  const [confirmReset, setConfirmReset] = useState(false);

  const counts: Record<Role, string> = {
    designer: `${state.assets.length} asset${state.assets.length === 1 ? "" : "s"} in the workflow`,
    reviewer: `${reviewQueue(state).length} awaiting review`,
    publisher: `${publishQueue(state).length} ready to publish${releaseQueue(state).length > 0 ? `, ${releaseQueue(state).length} waiting for the release step` : ""}`,
    visitor: `${publicRevisions(state).length} published demo icon${publicRevisions(state).length === 1 ? "" : "s"}`,
  };

  return (
    <div className="grid gap-8">
      <header className="max-w-2xl grid gap-3">
        <h1>Asset workflow studio</h1>
        <p className={LEAD}>
          A designer imports an SVG icon or border and submits it, a reviewer approves it or asks
          for changes, and a publisher puts approved demonstration samples in the public catalog.
        </p>
        <div className={NOTICE} role="note">
          <strong>Local simulation for development</strong>
          <span>
            Records live only in this browser&apos;s storage, and the role switcher stands in for
            sign-in. Nothing here is reviewed Khmer artwork: imported files stay unreviewed
            submissions, and samples are plain test shapes. The future API must enforce permissions
            and public visibility on the server.
          </span>
        </div>
      </header>

      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4 p-0">
        {ROLES.map((option) => {
          const link = ROLE_LINKS[option.id];
          const active = hydrated && role === option.id;
          return (
            <li
              key={option.id}
              className={cx(CARD, "grid content-start gap-3 p-5", active && "outline-2 outline-fg")}
            >
              <h2 className="text-lg">
                {option.label}
                {active ? <span className="sr-only"> (current role)</span> : null}
              </h2>
              <p className="text-sm text-fg-muted">{option.description}</p>
              <p className="text-sm">{hydrated ? counts[option.id] : "…"}</p>
              {active ? (
                <Link href={link.href} className={buttonClass("primary", "md", "w-fit")}>
                  {link.action}
                </Link>
              ) : (
                <button
                  type="button"
                  className={buttonClass("secondary", "md", "w-fit")}
                  onClick={() => setRole(option.id)}
                >
                  Act as {option.label}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <section className="max-w-2xl grid gap-2 text-sm" aria-labelledby="reset-title">
        <h2 id="reset-title" className="text-lg">
          Start over
        </h2>
        <p className="text-fg-muted">
          Removes every demonstration record from this browser. Package fixtures are not affected.
        </p>
        {confirmReset ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass("secondary")}
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
              }}
            >
              Yes, delete all demo records
            </button>
            <button
              type="button"
              className={buttonClass("ghost")}
              onClick={() => setConfirmReset(false)}
            >
              Keep them
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={buttonClass("ghost", "md", "w-fit")}
            onClick={() => setConfirmReset(true)}
          >
            Delete demo records…
          </button>
        )}
      </section>
    </div>
  );
}
