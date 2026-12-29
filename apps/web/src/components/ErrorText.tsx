"use client";

import { useErrorText } from "../i18n/errorText";
import type { ApiError } from "../lib/api/client";

/** An API error in the reader's language, with the API's own English words after it. */
export function ErrorText({ error }: { readonly error: Pick<ApiError, "code" | "message"> }) {
  const { text, detail } = useErrorText()(error);
  return (
    <>
      {text}
      {detail ? (
        <>
          {" "}
          <span lang="en">{detail}</span>
        </>
      ) : null}
    </>
  );
}
