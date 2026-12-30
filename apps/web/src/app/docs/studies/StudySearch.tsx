"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { createContext, use, useEffect, useId, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { StateMessage } from "../../../components/StateMessage";
import { FIELD, FIELD_LABEL, INPUT, STATUS, buttonClass } from "../../../components/ui";
import { matchesSearch } from "../../../lib/study-search";

const Query = createContext("");

interface Props {
  /** The text to search in, for each study on the page. */
  readonly texts: readonly string[];
  /** The studies, each in a `StudyMatch`. */
  readonly children: ReactNode;
}

/** A field that shows only the matching studies. The search stays in the URL, for going back. */
export function StudySearch({ texts, children, initial = "" }: Props & { initial?: string }) {
  const t = useTranslations("catalog");
  const id = useId();
  const [query, setQuery] = useState(initial);
  const count = texts.filter((text) => matchesSearch(text, query)).length;

  function search(value: string) {
    setQuery(value);
    const url = new URL(window.location.href);
    if (value.trim()) {
      url.searchParams.set("q", value);
      url.hash = "";
    } else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }

  // A link to a family the search has hidden shows all studies again, and then goes there.
  useEffect(() => {
    function onHashChange() {
      const target = decodeURIComponent(window.location.hash.slice(1));
      if (!target || document.getElementById(target)) return;
      flushSync(() => search(""));
      document.getElementById(target)?.scrollIntoView();
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <>
      <div role="search" className="mt-8 mb-6 grid max-w-md gap-2 print:hidden">
        <label className={FIELD} htmlFor={id}>
          <span className={FIELD_LABEL}>{t("search.label")}</span>
          <input
            id={id}
            type="search"
            className={INPUT}
            value={query}
            maxLength={100}
            placeholder={t("search.placeholder")}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => search(event.target.value)}
          />
        </label>
        <p role="status" className={STATUS}>
          {query.trim() && t("results", { count })}
        </p>
      </div>
      <Query value={query}>{children}</Query>
      {count === 0 && (
        <StateMessage title={t("empty.noStudyTitle")}>
          <p>{t("empty.noStudyText")}</p>
          <button type="button" className={buttonClass("secondary")} onClick={() => search("")}>
            {t("empty.allStudies")}
          </button>
        </StateMessage>
      )}
    </>
  );
}

/** Starts from a search in the URL (`?q=naga`). */
export function StudySearchFromParams(props: Props) {
  return <StudySearch {...props} initial={useSearchParams().get("q") ?? ""} />;
}

/** Shows its children while one of the studies in them matches the search. */
export function StudyMatch({ texts, children }: Props) {
  const query = use(Query);
  return texts.some((text) => matchesSearch(text, query)) ? children : null;
}
