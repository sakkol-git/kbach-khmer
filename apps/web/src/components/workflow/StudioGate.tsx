"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  STUDIO_ACCESS_CHANGED,
  isApiError,
  studioApi,
  type StudioIdentity,
  type StudioSession,
} from "../../lib/api/client";
import { canOpen } from "../../lib/workflow/studio";
import { useResource } from "../../lib/workflow/useApi";
import { Rosette } from "../Rosette";
import { CARD, STATUS_ERROR, badgeClass, buttonClass, cx } from "../ui";
import { EmptyState, LoadingState, ServiceError } from "./parts";
import { StudioNav } from "./StudioNav";

const Session = createContext<StudioSession | null>(null);

export function useStudio(): StudioSession {
  const session = useContext(Session);
  if (!session) throw new Error("Studio screens require a session check.");
  return session;
}

function notifyOtherTabs() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("khmercanvas-studio");
  channel.postMessage("changed");
  channel.close();
}

function SimulatorLogin({
  identities,
  ended,
  refresh,
}: {
  readonly identities: readonly StudioIdentity[];
  readonly ended: boolean;
  readonly refresh: () => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function launch(id: string) {
    setPending(id);
    setError("");
    try {
      await studioApi.signIn(id);
      notifyOtherTabs();
      refresh();
    } catch (failure) {
      setError(
        isApiError(failure) && failure.status === 403
          ? "This account has no active Studio access. Ask an administrator to check its membership."
          : isApiError(failure) && failure.status === 401
            ? "The launch expired. Choose an account again."
            : "Could not confirm sign-in. Check the local API and try again.",
      );
      setPending(null);
    }
  }

  return (
    <div
      className={cx(
        CARD,
        "mx-auto my-4 grid w-full max-w-lg overflow-hidden md:my-12 md:grid-cols-[2fr_3fr]",
      )}
    >
      <header className="relative isolate flex flex-col items-start gap-4 overflow-hidden bg-accent-subtle p-6 sm:p-9">
        <Rosette className="absolute -right-16 -bottom-24 -z-10 size-80 text-accent-text opacity-[.07]" />
        <span className={badgeClass("warning")}>Local MEAKEA simulator</span>
        <h1 className="max-w-[14ch] text-3xl">Contributor Studio</h1>
        <p className="max-w-[34ch] text-sm text-fg-muted">
          Use a test account to design, review or publish artwork. All sign-ins stay on this
          machine.
        </p>
        <Link href="/catalog" className="mt-auto pt-2 text-sm font-semibold">
          Browse without signing in →
        </Link>
      </header>
      <section aria-labelledby="select-account" className="grid min-w-0 gap-3 p-5 sm:p-8">
        <h2 id="select-account" className="text-xl">
          Choose a test account
        </h2>
        <p className="text-sm text-fg-muted">
          Each name describes a demo identity. Your assigned roles determine what you can do.
        </p>
        {ended && !error && (
          <p
            role="status"
            className="rounded-md bg-warning-subtle px-3 py-2 text-sm text-warning-text"
          >
            Your Studio session ended. Choose an account to sign in again.
          </p>
        )}
        <div aria-busy={!!pending} className="grid gap-2">
          {identities.map(({ id, displayName }) => (
            <button
              type="button"
              key={id}
              disabled={!!pending}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-border px-3 py-2 text-left text-sm font-medium hover:bg-fill disabled:cursor-wait disabled:opacity-60"
              onClick={() => void launch(id)}
            >
              <span
                aria-hidden="true"
                className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
              >
                {displayName.slice(0, 1)}
              </span>
              <span className="flex-1 wrap-anywhere">{displayName}</span>
              {pending === id ? (
                <span role="status">Signing in…</span>
              ) : (
                <span aria-hidden="true">→</span>
              )}
            </button>
          ))}
          {!identities.length && <p>No test accounts are available.</p>}
        </div>
        {error && (
          <p role="alert" className={STATUS_ERROR}>
            {error}
          </p>
        )}
      </section>
    </div>
  );
}

/** All private data is fetched by the enclosed client screens from the protected API. */
export function StudioGate({ children }: { readonly children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const hadSession = useRef(false);
  const [epoch, setEpoch] = useState(0);
  const session = useResource(`studio-session-${epoch}`, async (signal) => {
    const current = await studioApi.session(signal);
    if (current.member) hadSession.current = true;
    return { ...current, ended: hadSession.current && !current.member };
  });
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const { refresh } = session;
  useEffect(() => {
    const channel =
      typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("khmercanvas-studio");
    if (channel) channel.onmessage = refresh;
    window.addEventListener(STUDIO_ACCESS_CHANGED, refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      channel?.close();
      window.removeEventListener(STUDIO_ACCESS_CHANGED, refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [refresh]);

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await studioApi.signOut();
      hadSession.current = false;
      // Drop every private screen immediately, even if the next session read fails.
      setEpoch((value) => value + 1);
      router.replace("/studio");
      notifyOtherTabs();
    } catch {
      setError("Could not confirm sign-out. Check your connection and try again.");
    } finally {
      setSigningOut(false);
    }
  }

  if (session.status === "loading") return <LoadingState label="Checking Studio access…" />;
  if (session.status === "error") {
    return <ServiceError error={session.error} onRetry={refresh} what="Studio access" />;
  }
  if (session.refreshError && !session.data.member && session.data.mode !== "local") {
    return <ServiceError error={session.refreshError} onRetry={refresh} what="Studio access" />;
  }

  const { mode, member, identities } = session.data;
  if (mode === "disabled") {
    return (
      <EmptyState title="Studio is unavailable">
        <Link href="/catalog">Browse the public catalog</Link>
      </EmptyState>
    );
  }
  if (mode === "simulator" && !member) {
    return <SimulatorLogin identities={identities} ended={session.data.ended} refresh={refresh} />;
  }
  // Remount private content on account or role changes, including changes in other tabs.
  return (
    <Session.Provider value={session.data} key={member ? member.id + member.roles.join() : mode}>
      {session.refreshError && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-md bg-warning-subtle px-3 py-2 text-sm text-warning-text"
        >
          Could not recheck access. Your current screen is still open.
          <button type="button" className={buttonClass("secondary", "sm")} onClick={refresh}>
            Retry
          </button>
        </div>
      )}
      <StudioNav session={session.data} signingOut={signingOut} onSignOut={signOut} />
      {error && (
        <p role="alert" className={STATUS_ERROR}>
          {error}
        </p>
      )}
      <div>
        {canOpen(session.data, path) ? (
          children
        ) : (
          <EmptyState title="This page needs another role">
            <p>
              Choose an available workspace or ask a Studio administrator to update your access.
            </p>
            <Link href="/studio" className={buttonClass("secondary")}>
              Studio overview
            </Link>
          </EmptyState>
        )}
      </div>
    </Session.Provider>
  );
}
