"use client";

import { useTranslations } from "next-intl";

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { chooseCode, chosenTab, codeChoice, subscribeCodeChoice } from "../lib/code-choice";
import { Code } from "./Code";
import { CODE_BAR, CODE_FRAME, CODE_PRE } from "./CodeBlock";
import { CopyButton } from "./CopyButton";
import { TAB, TAB_LIST, cx } from "./ui";

export interface CodeTab {
  readonly id: string;
  readonly label: string;
  readonly code: string;
  readonly fileName: string;
}

interface CodeTabsProps {
  readonly tabs: readonly CodeTab[];
  /** Accessible name for the tab list. */
  readonly label: string;
  readonly wrap?: boolean;
}

/** Accessible tabs (WAI-ARIA tabs pattern, automatic activation) for code samples. */
export function CodeTabs({ tabs, label, wrap = false }: CodeTabsProps) {
  const t = useTranslations("shell.copy");
  const baseId = useId();
  const choice = useSyncExternalStore(subscribeCodeChoice, codeChoice, () => "");
  const selected = chosenTab(
    choice,
    tabs.map(({ id }) => id),
  );
  // Only a change fades in, not the page's first look.
  const [changed, setChanged] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs[selected];
  if (!current) return null;

  function choose(index: number) {
    const tab = tabs[index];
    if (!tab) return;
    chooseCode(tab.id);
    setChanged(true);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = tabs.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = selected === last ? 0 : selected + 1;
    else if (event.key === "ArrowLeft") next = selected === 0 ? last : selected - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    choose(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <div className={TAB_LIST} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={index === selected}
              aria-controls={`${baseId}-panel`}
              tabIndex={index === selected ? 0 : -1}
              className={TAB}
              onClick={() => choose(index)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div
        className={cx(CODE_FRAME, "mt-3")}
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${current.id}`}
      >
        <div className={CODE_BAR}>
          <span>{current.fileName}</span>
          <CopyButton text={current.code} label={t("code", { name: current.label })} />
        </div>
        <pre
          key={current.id}
          tabIndex={0}
          className={cx(CODE_PRE, wrap && "break-all whitespace-pre-wrap", changed && "soft-in")}
        >
          <Code>{current.code}</Code>
        </pre>
      </div>
    </div>
  );
}
