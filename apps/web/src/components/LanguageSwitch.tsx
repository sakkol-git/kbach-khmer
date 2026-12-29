"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { setLocale } from "../i18n/actions";
import { LOCALES, LOCALE_NAMES, type Locale } from "../i18n/config";

/**
 * Chooses the interface language. The page keeps its address, scroll position
 * and unsaved input: the server sends the same page in the other language.
 */
export function LanguageSwitch() {
  const t = useTranslations("shell.language");
  const current = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const otherTabs = useRef<BroadcastChannel | null>(null);

  // Without this, another open tab would mix both languages on its next link.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("khmercanvas-locale");
    channel.onmessage = () => router.refresh();
    otherTabs.current = channel;
    return () => channel.close();
  }, [router]);

  function choose(locale: Locale) {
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
      className="relative inline-flex gap-1"
      role="group"
      aria-label={t("label")}
      aria-busy={pending}
    >
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          className="touch-area min-h-control-compact cursor-pointer rounded-control px-2 text-small font-medium text-fg-muted transition-colors duration-(--duration-control) hover:text-fg aria-pressed:bg-fill-active aria-pressed:text-fg"
          aria-pressed={locale === current}
          onClick={() => choose(locale)}
        >
          {LOCALE_NAMES[locale]}
        </button>
      ))}
      <p
        role="status"
        className="max-w-xs absolute top-full left-0 z-10 mt-2 w-max rounded-control border border-border bg-surface-raised px-3 py-2 text-caption text-danger-text shadow-float empty:sr-only sm:right-0 sm:left-auto"
      >
        {failed ? t("failed") : null}
      </p>
    </div>
  );
}
