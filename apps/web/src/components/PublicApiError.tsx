"use client";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { buttonClass } from "./ui";
import { useErrorText } from "../i18n/errorText";
import type { ApiErrorCode } from "../lib/api/client";
import { API_BASE_URL } from "../lib/api/config";

/**
 * One quiet line on public pages when the catalog API cannot answer. Published assets
 * are then not shown at all: nothing is substituted from the package or a cache.
 */
export function PublicApiError({
  what,
  code,
  message,
}: {
  readonly what: "catalog" | "asset";
  readonly code: ApiErrorCode;
  /** The API's own words, in English. */
  readonly message: string;
}) {
  const t = useTranslations("errors");
  const { text, detail } = useErrorText()({ code, message });
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 pt-4 text-small text-fg-muted"
    >
      <span>{t(`load.${what}`)}</span>
      <button
        type="button"
        disabled={pending}
        className={buttonClass("ghost", "compact", "-ml-3")}
        onClick={() => start(() => router.refresh())}
      >
        {pending ? t("retrying") : t("retry")}
      </button>
      <details>
        <summary className="cursor-pointer">{t("details")}</summary>
        <p>{text}</p>
        {detail ? <p lang="en">{detail}</p> : null}
        <p>
          {t.rich("apiAddress", {
            url: API_BASE_URL,
            code: (url) => <code lang="en">{url}</code>,
          })}
        </p>
      </details>
    </div>
  );
}
