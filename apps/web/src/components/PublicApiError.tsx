"use client";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { buttonClass } from "./ui";
import { useErrorText } from "../i18n/errorText";
import type { ApiErrorCode } from "../lib/api/client";
import { API_BASE_URL } from "../lib/api/config";

/**
 * What a visitor can do when the catalog API cannot answer: try again, or go where
 * `children` lead. The message around it says what happened. Published assets are then
 * not shown at all: nothing is substituted from the package or a cache.
 */
export function PublicApiError({
  code,
  message,
  children,
}: {
  readonly code: ApiErrorCode;
  /** The API's own words, in English. */
  readonly message: string;
  /** Links to somewhere that does not need the API, as secondary buttons. */
  readonly children?: ReactNode;
}) {
  const t = useTranslations("errors");
  const { text, detail } = useErrorText()({ code, message });
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="grid justify-items-start gap-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          className={buttonClass("primary")}
          onClick={() => start(() => router.refresh())}
        >
          {pending ? t("retrying") : t("retry")}
        </button>
        {children}
      </div>
      <details className="text-small">
        <summary className="cursor-pointer">{t("details")}</summary>
        <p>{text}</p>
        {detail ? <p lang="en">{detail}</p> : null}
        <p>
          {t.rich("apiAddress", {
            url: API_BASE_URL,
            code: (url) => (
              <code translate="no" lang="en">
                {url}
              </code>
            ),
          })}
        </p>
      </details>
    </div>
  );
}
