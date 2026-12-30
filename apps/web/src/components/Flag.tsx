import { useId } from "react";
import type { Locale } from "../i18n/config";

/** The flag beside a language's name. Decorative: the name is always written next to it. */
export function Flag({ locale }: { readonly locale: Locale }) {
  const clip = useId();
  return (
    <svg
      viewBox="0 0 24 16"
      className="h-4 w-6 flex-none"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {locale === "km" ? (
        <>
          <path fill="#032ea1" d="M0 0h24v16H0z" />
          <path fill="#e00025" d="M0 4h24v8H0z" />
          {/* Angkor Wat, reduced to its three towers and steps. */}
          <path
            fill="#fff"
            d="M6.5 11.5v-.9h.8v-.9h1V8.1c0-.9.6-1.2.9-2 .3.8.9 1.1.9 2v.7h.8V7.2c0-1.2.7-1.6 1.1-2.7.4 1.1 1.1 1.5 1.1 2.7v1.6h.8v-.7c0-.9.6-1.2.9-2 .3.8.9 1.1.9 2v1.6h1v.9h.8v.9z"
          />
        </>
      ) : (
        <>
          <clipPath id={clip}>
            <path d="M12 8h12v8zM12 8v8H0zM12 8H0V0zM12 8V0h12z" />
          </clipPath>
          <path fill="#012169" d="M0 0h24v16H0z" />
          <path stroke="#fff" strokeWidth="3.2" d="M0 0l24 16M24 0L0 16" />
          <path
            stroke="#c8102e"
            strokeWidth="2.1"
            clipPath={`url(#${clip})`}
            d="M0 0l24 16M24 0L0 16"
          />
          <path stroke="#fff" strokeWidth="5.3" d="M12 0v16M0 8h24" />
          <path stroke="#c8102e" strokeWidth="3.2" d="M12 0v16M0 8h24" />
        </>
      )}
    </svg>
  );
}
