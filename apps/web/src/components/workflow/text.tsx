"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatLocal } from "../../i18n/format";
import type { FieldProblem } from "../../lib/workflow/model";
import type { WriteResult } from "../../lib/workflow/write";
import { ErrorText } from "../ErrorText";

/** Formats a moment for the reader, such as "30 Dec, 13:05". Empty without one. */
export function useTime() {
  const locale = useLocale();
  return (iso: string | null | undefined) => (iso ? formatLocal(iso, locale) : "");
}

export type Failure = Exclude<WriteResult, { kind: "done" }>;

/** Why a write did not go through. */
export function FailureText({ of }: { readonly of: Failure }) {
  const t = useTranslations("workflow.write");
  return of.kind === "rejected" ? <ErrorText error={of.error} /> : t(of.kind);
}

/** What is wrong with one field. Found here, or by the API, whose English is kept as a detail. */
export function ProblemText({ of }: { readonly of: FieldProblem }) {
  const issues = useTranslations("workflow.issue");
  const fields = useTranslations("errors.field");
  const english = useLocale() === "en";
  if ("issue" in of) return issues(of.issue);
  if (english) return of.detail;
  return (
    <>
      {fields(of.code ?? "unknown")} <span lang="en">{of.detail}</span>
    </>
  );
}
