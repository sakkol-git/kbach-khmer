"use client";

import { useTranslations } from "next-intl";
import { Link } from "../Link";
import type { LaunchFailure } from "./launch";
import { QrSignIn } from "./QrSignIn";

/** People scan a code with the MEAKEA app, or the MEAKEA portal opens this page with one. */
export function MeakeaLogin({
  failure,
  ended,
  onSignedIn,
}: {
  readonly failure: LaunchFailure | null;
  readonly ended: boolean;
  readonly onSignedIn: () => void;
}) {
  const t = useTranslations("studio.meakea");
  return (
    <div className="mx-auto grid w-full max-w-md grid-cols-[minmax(0,1fr)] gap-6 py-4 sm:py-10">
      <QrSignIn title={t("title")} onSignedIn={onSignedIn}>
        {failure ? (
          <p role="alert" className="font-medium text-danger-text">
            {t(`error.${failure}`)}
          </p>
        ) : ended ? (
          <p role="status" className="font-medium text-fg">
            {t("ended")}
          </p>
        ) : null}
        <p>{t("text")}</p>
      </QrSignIn>
      <Link href="/catalog" className="justify-self-center text-small">
        {t("browse")}
      </Link>
    </div>
  );
}
