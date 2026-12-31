"use client";

import { useTranslations } from "next-intl";
import { Link } from "../Link";
import { STATUS_ERROR } from "../ui";
import { EmptyState } from "../workflow/parts";

export type LaunchFailure = "noAccess" | "expired" | "failed";

/** People sign in on the MEAKEA portal, which then opens this page with a code. */
export function MeakeaLogin({
  failure,
  ended,
}: {
  readonly failure: LaunchFailure | null;
  readonly ended: boolean;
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
      <Link href="/catalog">{t("browse")}</Link>
    </EmptyState>
  );
}
