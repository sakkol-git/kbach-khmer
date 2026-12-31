"use client";

import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useState } from "react";
import { studioApi, type QrCode as Code } from "../../lib/api/client";
import { STATUS, STATUS_ERROR, buttonClass } from "../ui";
import { launchFailureOf, type LaunchFailure } from "./launch";
import { followQr } from "./qr";
import { QrCode } from "./QrCode";

type View =
  | { readonly step: "idle" | "starting" | "unavailable" | "rejected" | "expired" }
  | { readonly step: "showing"; readonly code: Code; readonly scanned: boolean }
  | { readonly step: "failed"; readonly failure: LaunchFailure };

/** Sign in by scanning a code with the MEAKEA app. A code is only made when someone asks for one. */
export function QrSignIn({ onSignedIn }: { readonly onSignedIn: () => void }) {
  const t = useTranslations("studio.meakea");
  const [view, setView] = useState<View>({ step: "idle" });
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

  if (view.step === "showing") {
    return (
      <div className="grid w-full justify-items-start gap-4">
        <QrCode text={view.code.link} label={t("qr.label")} />
        <p role="status" className={STATUS}>
          {view.scanned ? t("qr.scanned") : t("qr.waiting")}
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={view.code.link}
            className={buttonClass("primary", "standard", "pointer-fine:hidden")}
          >
            {t("qr.open")}
          </a>
          <button
            type="button"
            className={buttonClass("secondary")}
            onClick={() => cancel(view.code.id)}
          >
            {t("qr.cancel")}
          </button>
        </div>
      </div>
    );
  }

  const problem =
    view.step === "failed"
      ? t(`error.${view.failure}`)
      : view.step === "idle" || view.step === "starting"
        ? null
        : t(`qr.${view.step}`);
  return (
    <div className="grid justify-items-start gap-4">
      {problem && (
        <p role="alert" className={STATUS_ERROR}>
          {problem}
        </p>
      )}
      <button
        type="button"
        className={buttonClass("primary")}
        disabled={view.step === "starting"}
        onClick={start}
      >
        {view.step === "starting" ? t("qr.starting") : problem ? t("qr.again") : t("qr.show")}
      </button>
    </div>
  );
}
