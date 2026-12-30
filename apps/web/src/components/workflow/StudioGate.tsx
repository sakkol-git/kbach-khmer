"use client";

import { useTranslations } from "next-intl";
import { Link } from "../Link";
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
  type ApiError,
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
import { ErrorText } from "../ErrorText";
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
  const t = useTranslations("studio");
  return (
    <header className="grid content-start justify-items-start gap-4">
      <span className={badgeClass("warning")}>
        {demo ? t("login.demoServer") : t("login.simulator")}
      </span>
      <h1>{t("name")}</h1>
      <p className="max-w-sm text-subheading text-fg-muted">
        {t("login.text")} {demo ? t("login.shared") : t("login.local")}
      </p>
      <Link href="/catalog" className="flex min-h-control items-center font-medium">
        {t("login.browse")}
      </Link>
    </header>
  );
}

function AccessCodeForm({ refresh }: { readonly refresh: () => void }) {
  const t = useTranslations("studio.code");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<"empty" | "failed" | ApiError | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = input.current?.value.trim() ?? "";
    if (!code) {
      setError("empty");
      input.current?.focus();
      return;
    }
    setPending(true);
    setError(null);
    try {
      await studioApi.enterDemo(code);
      notifyOtherTabs();
      refresh();
    } catch (failure) {
      setError(
        isApiError(failure) && (failure.status === 422 || failure.status === 429)
          ? failure
          : "failed",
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
            {t("label")}
          </label>
          <input
            ref={input}
            id="demo-code"
            type="password"
            autoComplete="off"
            className={INPUT}
            aria-invalid={error ? true : undefined}
            aria-describedby="demo-code-help"
            onChange={() => setError(null)}
          />
          <p
            id="demo-code-help"
            role={error ? "alert" : undefined}
            className={error ? STATUS_ERROR : FIELD_HELP}
          >
            {error === null ? (
              t("help")
            ) : typeof error === "string" ? (
              t(error)
            ) : error.status === 422 ? (
              t("wrong")
            ) : (
              <ErrorText error={error} />
            )}
          </p>
        </div>
        <button type="submit" className={buttonClass("primary")} disabled={pending}>
          {pending ? t("checking") : t("submit")}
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
  const t = useTranslations("studio.login");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<"noAccess" | "expired" | "demo" | "local" | null>(null);

  async function launch(id: string) {
    setPending(id);
    setError(null);
    try {
      await studioApi.signIn(id);
      notifyOtherTabs();
      refresh();
    } catch (failure) {
      setError(
        isApiError(failure) && failure.status === 403
          ? "noAccess"
          : isApiError(failure) && failure.status === 401
            ? "expired"
            : demo
              ? "demo"
              : "local",
      );
      setPending(null);
    }
  }

  return (
    <div className="grid gap-x-16 gap-y-10 py-8 md:grid-cols-2 md:py-12">
      <LoginIntro demo={demo} />
      <section aria-labelledby="select-account" className="grid min-w-0 content-start gap-4">
        <h2 id="select-account" className="text-subheading">
          {t("choose")}
        </h2>
        <p className="text-small text-fg-muted">{t("chooseText")}</p>
        {ended && !error && (
          <p
            role="status"
            className="rounded-control bg-warning-subtle px-3 py-2 text-small text-warning-text"
          >
            {t("ended")}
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
                <span role="status">{t("signingIn")}</span>
              ) : (
                <span aria-hidden="true">→</span>
              )}
            </button>
          ))}
          {!identities.length && <p>{t("none")}</p>}
        </div>
        {error && (
          <p role="alert" className={STATUS_ERROR}>
            {t(`error.${error}`)}
          </p>
        )}
      </section>
    </div>
  );
}

/** All private data is fetched by the enclosed client screens from the protected API. */
export function StudioGate({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("studio");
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
  const [signOutFailed, setSignOutFailed] = useState(false);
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
    setSignOutFailed(false);
    try {
      await studioApi.signOut();
      hadSession.current = false;
      // Drop every private screen immediately, even if the next session read fails.
      setEpoch((value) => value + 1);
      router.replace("/studio");
      notifyOtherTabs();
    } catch {
      setSignOutFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (session.status === "loading") return <LoadingState of="access" />;
  if (session.status === "error") {
    return <ServiceError error={session.error} onRetry={refresh} of="access" />;
  }
  if (session.refreshError && !session.data.member && session.data.mode !== "local") {
    return <ServiceError error={session.refreshError} onRetry={refresh} of="access" />;
  }

  const { mode, member, identities } = session.data;
  if (mode === "disabled") {
    return (
      <EmptyState title={t("access.disabled")}>
        <Link href="/catalog">{t("access.public")}</Link>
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
          {t("access.recheck")}
          <button type="button" className={buttonClass("secondary", "compact")} onClick={refresh}>
            {t("access.retry")}
          </button>
        </div>
      )}
      <StudioNav session={session.data} signingOut={signingOut} onSignOut={signOut} />
      {signOutFailed && (
        <p role="alert" className={STATUS_ERROR}>
          {t("access.signOutFailed")}
        </p>
      )}
      <div>
        {canOpen(session.data, path) ? (
          children
        ) : (
          <EmptyState title={t("access.roleTitle")}>
            <p>{t("access.roleText")}</p>
            <Link href="/studio" className={buttonClass("secondary")}>
              {t("overview")}
            </Link>
          </EmptyState>
        )}
      </div>
    </Session.Provider>
  );
}
