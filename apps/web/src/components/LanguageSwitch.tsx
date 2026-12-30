"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { setLocale } from "../i18n/actions";
import { LOCALE_NAMES, type Locale } from "../i18n/config";
import { Flag } from "./Flag";
import { buttonClass, cx } from "./ui";

/** The order in the menu. */
const OPTIONS: readonly Locale[] = ["km", "en"];

/**
 * A menu that chooses the interface language. The page keeps its address, scroll position
 * and unsaved input: the server sends the same page in the other language.
 */
export function LanguageSwitch() {
  const t = useTranslations("shell.language");
  const current = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const otherTabs = useRef<BroadcastChannel | null>(null);

  // Without this, another open tab would mix both languages on its next link.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("khmercanvas-locale");
    channel.onmessage = () => router.refresh();
    otherTabs.current = channel;
    return () => channel.close();
  }, [router]);

  useEffect(() => {
    if (!open) return;
    items.current[OPTIONS.findIndex((locale) => locale === current)]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open, current]);

  function close() {
    trigger.current?.focus();
    setOpen(false);
  }

  function onKeyDown(event: ReactKeyboardEvent) {
    if (!open) {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      setOpen(true);
      return;
    }
    const last = OPTIONS.length - 1;
    const at = items.current.findIndex((item) => item === document.activeElement);
    const target = {
      ArrowDown: at === last ? 0 : at + 1,
      ArrowUp: at <= 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      items.current[target]?.focus();
    } else if (event.key === "Escape") {
      // Only this menu: the phone menu around it stays open.
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      // The browser then moves on from the button.
      close();
    }
  }

  function choose(locale: Locale) {
    close();
    if (locale === current || pending) return;
    start(async () => {
      try {
        await setLocale(locale);
        otherTabs.current?.postMessage(locale);
        setFailed(false);
      } catch {
        // Offline, for example. An uncaught error would replace the whole page.
        setFailed(true);
      }
    });
  }

  return (
    <div
      ref={box}
      className="relative inline-flex"
      aria-busy={pending}
      onKeyDown={onKeyDown}
      // Some browsers do not focus a clicked button. The phone menu around this
      // one would then see the focus leave, and close before the click arrives.
      onMouseDown={(event) => {
        if (open) event.preventDefault();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={buttonClass("secondary", "compact")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Flag locale={current} />
        <span className="sr-only">{t("label")}</span>
        <span lang={current}>{LOCALE_NAMES[current]}</span>
        <svg
          viewBox="0 0 16 16"
          className={cx(
            "size-4 text-fg-muted transition-transform duration-(--duration-control)",
            open && "rotate-180",
          )}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={t("label")}
          className="absolute top-full left-0 z-10 mt-2 grid w-max min-w-full gap-1 rounded-panel border border-border bg-surface-raised p-1 shadow-float sm:right-0 sm:left-auto"
        >
          {OPTIONS.map((locale, index) => (
            <button
              key={locale}
              ref={(item) => {
                items.current[index] = item;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={locale === current}
              tabIndex={-1}
              lang={locale}
              className="flex min-h-control cursor-pointer items-center gap-3 rounded-control px-3 text-small font-medium text-fg-muted transition-colors duration-(--duration-press) hover:bg-fill hover:text-fg focus-visible:ring-offset-0 aria-checked:text-fg"
              onClick={() => choose(locale)}
            >
              <Flag locale={locale} />
              {LOCALE_NAMES[locale]}
              <svg
                viewBox="0 0 16 16"
                className={cx("ml-auto size-4", locale !== current && "invisible")}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <path d="M3 8.5l3.5 3.5L13 4.5" />
              </svg>
            </button>
          ))}
        </div>
      )}
      <p
        role="status"
        className="max-w-xs absolute top-full left-0 z-10 mt-2 w-max rounded-control border border-border bg-surface-raised px-3 py-2 text-caption text-danger-text shadow-float empty:sr-only sm:right-0 sm:left-auto"
      >
        {failed ? t("failed") : null}
      </p>
    </div>
  );
}
