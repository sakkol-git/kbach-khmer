"use client";

import { useTranslations } from "next-intl";
import { Link } from "../Link";
import { STATUS_ERROR } from "../ui";
import { EmptyState } from "../workflow/parts";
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
    <EmptyState title={t("title")}>
      {failure ? (
        <p role="alert" className={STATUS_ERROR}>
          {t(`error.${failure}`)}
        </p>
      ) : ended ? (
        <p role="status">{t("ended")}</p>
      ) : null}
      <p>{t("text")}</p>
      <QrSignIn onSignedIn={onSignedIn} />
      <Link href="/catalog">{t("browse")}</Link>
    </EmptyState>
  );
}
