"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  STUDIO_ACCESS_CHANGED,
  hasTestAccounts,
  isApiError,
  studioApi,
  type StudioIdentity,
  type StudioSession,
} from "../../lib/api/client";
import { canOpen } from "../../lib/workflow/studio";
import { useResource } from "../../lib/workflow/useApi";
import {
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  STATUS_ERROR,
  badgeClass,
  buttonClass,
} from "../ui";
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

/** The heading beside both sign-in steps. */
function LoginIntro({ demo }: { readonly demo: boolean }) {
  return (
    <header className="grid content-start justify-items-start gap-4">
      <span className={badgeClass("warning")}>
        {demo ? "Demo and test server" : "Local MEAKEA simulator"}
      </span>
      <h1>Contributor Studio</h1>
      <p className="max-w-sm text-subheading text-fg-muted">
        Use a test account to design, review or publish artwork.{" "}
        {demo
          ? "Everyone with the code shares these accounts, so use test data only."
          : "All sign-ins stay on this machine."}
      </p>
      <Link href="/catalog" className="flex min-h-control items-center font-medium">
        Browse without signing in
      </Link>
    </header>
  );
}

function AccessCodeForm({ refresh }: { readonly refresh: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = input.current?.value.trim() ?? "";
    if (!code) {
      setError("Enter the access code.");
      input.current?.focus();
      return;
    }
    setPending(true);
    setError("");
    try {
      await studioApi.enterDemo(code);
      notifyOtherTabs();
      refresh();
    } catch (failure) {
      setError(
        isApiError(failure) && (failure.status === 422 || failure.status === 429)
          ? failure.message
          : "Could not check the code. Try again.",
      );
      setPending(false);
      input.current?.focus();
    }
  }

  return (
    <div className="grid gap-x-16 gap-y-10 py-8 md:grid-cols-2 md:py-12">
      <LoginIntro demo />
      <form noValidate onSubmit={unlock} className="grid content-start justify-items-start gap-4">
        <div className={`${FIELD} w-full max-w-sm`}>
          <label htmlFor="demo-code" className={FIELD_LABEL}>
            Access code
          </label>
          <input
            ref={input}
            id="demo-code"
            type="password"
            autoComplete="off"
            className={INPUT}
            aria-invalid={error ? true : undefined}
            aria-describedby="demo-code-help"
            onChange={() => setError("")}
          />
          <p
            id="demo-code-help"
            role={error ? "alert" : undefined}
            className={error ? STATUS_ERROR : FIELD_HELP}
          >
            {error || "Ask the project team for the code."}
          </p>
        </div>
        <button type="submit" className={buttonClass("primary")} disabled={pending}>
          {pending ? "Checking…" : "Continue"}
        </button>
      </form>
    </div>
  );
}

function SimulatorLogin({
  identities,
  ended,
  demo,
  refresh,
}: {
  readonly identities: readonly StudioIdentity[];
  readonly ended: boolean;
  readonly demo: boolean;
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
            : demo
              ? "Could not confirm sign-in. Try again."
              : "Could not confirm sign-in. Check the local API and try again.",
      );
      setPending(null);
    }
  }

  return (
    <div className="grid gap-x-16 gap-y-10 py-8 md:grid-cols-2 md:py-12">
      <LoginIntro demo={demo} />
      <section aria-labelledby="select-account" className="grid min-w-0 content-start gap-4">
        <h2 id="select-account" className="text-subheading">
          Choose a test account
        </h2>
        <p className="text-small text-fg-muted">
          Each name describes a demo identity. Your assigned roles determine what you can do.
        </p>
        {ended && !error && (
          <p
            role="status"
            className="rounded-control bg-warning-subtle px-3 py-2 text-small text-warning-text"
          >
            Your Studio session ended. Choose an account to sign in again.
          </p>
        )}
        <div aria-busy={!!pending} className="border-t border-border">
          {identities.map(({ id, displayName }) => (
            <button
              type="button"
              key={id}
              disabled={!!pending}
              className="flex min-h-control w-full cursor-pointer items-center gap-4 border-b border-border py-3 text-left font-medium transition-colors duration-(--duration-press) hover:bg-fill disabled:cursor-wait disabled:opacity-60"
              onClick={() => void launch(id)}
            >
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
  if (hasTestAccounts(session.data) && !member) {
    if (session.data.codeRequired) return <AccessCodeForm refresh={refresh} />;
    return (
      <SimulatorLogin
        identities={identities}
        ended={session.data.ended}
        demo={mode === "demo"}
        refresh={refresh}
      />
    );
  }
  // Remount private content on account or role changes, including changes in other tabs.
  return (
    <Session.Provider value={session.data} key={member ? member.id + member.roles.join() : mode}>
      {session.refreshError && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-control bg-warning-subtle px-3 py-2 text-small text-warning-text"
        >
          Could not recheck access. Your current screen is still open.
          <button type="button" className={buttonClass("secondary", "compact")} onClick={refresh}>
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
