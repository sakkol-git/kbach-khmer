"use client";

import { useTranslations } from "next-intl";
import { Link } from "../components/Link";
import { useEffect } from "react";
import { StatePage } from "../components/StateMessage";
import { buttonClass } from "../components/ui";

export default function ErrorPage({
  error,
  retry,
}: {
  readonly error: unknown;
  readonly retry: () => void;
}) {
  const t = useTranslations("shell.error");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatePage title={t("title")}>
      <p role="alert">{t("text")}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass("primary")} onClick={retry}>
          {t("retry")}
        </button>
        <Link href="/catalog" className={buttonClass("secondary")}>
          {t("catalog")}
        </Link>
      </div>
    </StatePage>
  );
}
