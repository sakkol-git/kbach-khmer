"use client";

import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { studioApi, type QrCode as Code } from "../../lib/api/client";
import { Rosette } from "../Rosette";
import { CARD, buttonClass, cx } from "../ui";
import { launchFailureOf, type LaunchFailure } from "./launch";
import { followQr } from "./qr";
import { QrCode, QrPlaceholder } from "./QrCode";

type View =
  | { readonly step: "idle" | "starting" | "unavailable" | "rejected" | "expired" }
  | { readonly step: "showing"; readonly code: Code; readonly scanned: boolean }
  | { readonly step: "failed"; readonly failure: LaunchFailure };

const FIRST: View = { step: "idle" };

/** The square that holds the code, or the button that asks for one. It never changes size. */
const STAGE = "relative aspect-square w-72 max-w-full rounded-panel";

/** For a button that takes the place of the one just pressed, so the keyboard stays there. */
function takeFocus(button: HTMLButtonElement | null) {
  button?.focus({ preventScroll: true });
}

/** How long the code still works. The text beside the code says so in words. */
function TimeLeft({ seconds }: { readonly seconds: number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const end = Date.now() + seconds * 1_000;
    const timer = setInterval(() => {
      setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1_000)));
    }, 1_000);
    return () => clearInterval(timer);
  }, [seconds]);
  return (
    <div aria-hidden="true" className="flex items-center gap-3 text-caption text-fg-muted">
      <div className="h-1 flex-1 overflow-hidden rounded-control bg-fill-active">
        <div
          className="h-full origin-left bg-action transition-[scale] duration-(--duration-draw) ease-linear"
          style={{ scale: `${seconds > 0 ? left / seconds : 0} 1` }}
        />
      </div>
      <span className="tabular-nums">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
      </span>
    </div>
  );
}

/** A phone with a check mark: the code was read. */
function PhoneCheck() {
  return (
    <span className="soft-in absolute inset-0 grid place-items-center">
      <span className="grid size-20 place-items-center rounded-full bg-action text-on-action">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-control"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="6" y="2" width="12" height="20" rx="2.5" />
          <path d="m9.25 12 2 2 3.5-4" />
        </svg>
      </span>
    </span>
  );
}

/**
 * Sign in by scanning a code with the MEAKEA app. A code is only made when someone asks for one.
 * `children` is what to do first; what happens with the code then takes its place.
 */
export function QrSignIn({
  title,
  children,
  onSignedIn,
}: {
  readonly title: string;
  readonly children: ReactNode;
  readonly onSignedIn: () => void;
}) {
  const t = useTranslations("studio.meakea");
  const [view, setView] = useState<View>(FIRST);
  const code = view.step === "showing" ? view.code : null;
  const signedIn = useEffectEvent(onSignedIn);

  useEffect(() => {
    if (!code) return;
    const stop = new AbortController();
    followQr(
      code,
      studioApi.checkQr,
      () => setView({ step: "showing", code, scanned: true }),
      stop.signal,
    ).then(
      (result) => (result === "confirmed" ? signedIn() : setView({ step: result })),
      (error: unknown) => {
        if (!stop.signal.aborted) setView({ step: "failed", failure: launchFailureOf(error) });
      },
    );
    return () => stop.abort();
  }, [code]);

  async function start() {
    setView({ step: "starting" });
    try {
      setView({ step: "showing", code: await studioApi.startQr(), scanned: false });
    } catch (error) {
      const failure = launchFailureOf(error);
      setView(failure === "rejected" ? { step: "failed", failure } : { step: "unavailable" });
    }
  }

  function cancel(id: string) {
    setView({ step: "idle" });
    // The code expires by itself if this does not arrive.
    studioApi.cancelQr(id).catch(() => {});
  }

  const failure =
    view.step === "failed"
      ? t(`error.${view.failure}`)
      : view.step === "unavailable"
        ? t("qr.unavailable")
        : null;
  /** The code ended the way codes do, so this is news and not a failure. */
  const ended = view.step === "rejected" || view.step === "expired" ? t(`qr.${view.step}`) : null;

  return (
    <section
      className={cx(
        CARD,
        "grid grid-cols-[minmax(0,1fr)] overflow-hidden md:grid-cols-[minmax(0,1fr)_auto]",
      )}
    >
      <div className="flex flex-col gap-4 p-6 sm:p-8">
        <Rosette className="size-control-compact" />
        <h1 className="text-heading">{title}</h1>
        <div className="grid gap-3 text-fg-muted">
          {failure && (
            <p role="alert" className="font-medium text-danger-text">
              {failure}
            </p>
          )}
          <p role="status" className="empty:hidden">
            {code
              ? view.step === "showing" && view.scanned
                ? t("qr.scanned")
                : t("qr.waiting")
              : ended}
          </p>
          {(view.step === "idle" || view.step === "starting") && children}
        </div>
        {view.step === "showing" && !view.scanned && (
          <div className="mt-auto pt-2">
            <TimeLeft key={view.code.id} seconds={view.code.expiresInSeconds} />
          </div>
        )}
        {code && (
          <div
            className={cx(
              "flex flex-wrap gap-2",
              view.step === "showing" && view.scanned && "mt-auto pt-2",
            )}
          >
            <a
              href={code.link}
              className={buttonClass("primary", "standard", "pointer-fine:hidden")}
            >
              {t("qr.open")}
            </a>
            <button
              ref={takeFocus}
              type="button"
              className={buttonClass("secondary")}
              onClick={() => cancel(code.id)}
            >
              {t("qr.cancel")}
            </button>
          </div>
        )}
      </div>

      <div className="grid place-items-center border-t border-border-subtle bg-surface p-6 sm:p-8 md:border-t-0 md:border-l">
        {view.step === "showing" ? (
          // White in the dark theme too, with the light theme's ink on it.
          <div
            data-theme="light"
            className={cx(STAGE, "art-theme soft-in overflow-hidden border border-border bg-bg")}
          >
            <QrCode
              text={view.code.link}
              label={t("qr.label")}
              className={cx(
                "size-full transition-opacity duration-(--duration-panel)",
                view.scanned && "opacity-10",
              )}
            />
            {view.scanned && <PhoneCheck />}
          </div>
        ) : (
          <div className={cx(STAGE, "grid place-items-center bg-fill")}>
            <QrPlaceholder
              className={cx(
                "absolute inset-0 size-full text-border-control opacity-40",
                view.step === "starting" && "animate-pulse",
              )}
            />
            <button
              ref={view === FIRST ? undefined : takeFocus}
              type="button"
              className={buttonClass("primary", "standard", "relative")}
              disabled={view.step === "starting"}
              onClick={start}
            >
              {view.step === "starting"
                ? t("qr.starting")
                : view.step === "idle"
                  ? t("qr.show")
                  : t("qr.again")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
