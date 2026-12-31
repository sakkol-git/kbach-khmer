"use client";

import { useTranslations } from "next-intl";
import { Link } from "../Link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  STUDIO_ACCESS_CHANGED,
  studioApi,
  type LaunchTicket,
  type StudioSession,
} from "../../lib/api/client";
import { canOpen } from "../../lib/workflow/studio";
import { useResource } from "../../lib/workflow/useApi";
import { STATUS_ERROR, buttonClass } from "../ui";
import { launchFailureOf, takeLaunchTicket, type LaunchFailure } from "../meakea/launch";
import { MeakeaLogin } from "../meakea/MeakeaLogin";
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

/** All private data is fetched by the enclosed client screens from the protected API. */
export function StudioGate({ children }: { readonly children: ReactNode }) {
  const t = useTranslations("studio");
  const path = usePathname();
  const router = useRouter();
  const hadSession = useRef(false);
  const [epoch, setEpoch] = useState(0);
  const launching = useRef<Promise<void> | null>(null);
  const launchFailure = useRef<LaunchFailure | null>(null);

  /** Whoever opened Studio from MEAKEA replaces the person who used this browser before. */
  async function launch(ticket: LaunchTicket, signedIn: boolean) {
    try {
      if (signedIn) {
        await studioApi.signOut();
        await studioApi.session();
      }
      await studioApi.signInFromMeakea(ticket);
      launchFailure.current = null;
      notifyOtherTabs();
    } catch (failure) {
      launchFailure.current = launchFailureOf(failure);
    }
  }

  const session = useResource(`studio-session-${epoch}`, async (signal) => {
    // A code works once. A reload of this data during the exchange waits for it.
    await launching.current;
    let current = await studioApi.session(signal);
    const ticket = current.mode === "meakea" ? takeLaunchTicket() : null;
    if (ticket) {
      launching.current = launch(ticket, current.member !== null);
      await launching.current;
      current = await studioApi.session(signal);
    }
    if (current.member) hadSession.current = true;
    return {
      ...current,
      ended: hadSession.current && !current.member,
      failure: launchFailure.current,
    };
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

  function finishQrSignIn() {
    launchFailure.current = null;
    refresh();
    notifyOtherTabs();
  }

  async function signOut() {
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      await studioApi.signOut();
      hadSession.current = false;
      launchFailure.current = null;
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
  if (session.refreshError && !session.data.member) {
    return <ServiceError error={session.refreshError} onRetry={refresh} of="access" />;
  }

  const { mode, member } = session.data;
  if (mode === "disabled") {
    return (
      <EmptyState title={t("access.disabled")}>
        <Link href="/catalog">{t("access.public")}</Link>
      </EmptyState>
    );
  }
  if (!member) {
    return (
      <MeakeaLogin
        failure={session.data.failure}
        ended={session.data.ended}
        onSignedIn={finishQrSignIn}
      />
    );
  }
  // Remount private content on account or role changes, including changes in other tabs.
  return (
    <Session.Provider value={session.data} key={member.id + member.roles.join()}>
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
