"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { CopyButton } from "./CopyButton";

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
  const baseId = useId();
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs[Math.min(selected, tabs.length - 1)];
  if (!current) return null;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const last = tabs.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = selected === last ? 0 : selected + 1;
    else if (event.key === "ArrowLeft") next = selected === 0 ? last : selected - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    setSelected(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="tabs">
      <div className="tabs__header">
        <div className="tabs__list" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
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
              className="tabs__tab"
              onClick={() => setSelected(index)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div
        className={wrap ? "code-block code-block--wrap tabs__panel" : "code-block tabs__panel"}
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${current.id}`}
      >
        <div className="code-block__bar">
          <span>{current.fileName}</span>
          <CopyButton text={current.code} label={`${current.label} code`} />
        </div>
        <pre tabIndex={0}>
          <code>{current.code}</code>
        </pre>
      </div>
    </div>
  );
}
