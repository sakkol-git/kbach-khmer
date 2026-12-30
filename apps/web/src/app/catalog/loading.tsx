import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";

/** The catalog's own layout, empty, so nothing jumps when the artwork arrives. */
export default function Loading() {
  const t = useTranslations("catalog");
  return (
    <div role="status">
      <span className="sr-only">{t("loading")}</span>
      <div className="catalog" aria-hidden="true">
        <div className="catalog-side">
          <div className="grid gap-8">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-20 animate-pulse bg-fill" />
            ))}
          </div>
        </div>
        {/* A screen high at least, so the footer never shows here and then jumps away. */}
        <div className="catalog-main min-h-dvh pb-16">
          <div className="container-page pt-8">
            <div className="h-12 w-48 animate-pulse bg-fill" />
            <div className="mt-2 h-5" />
          </div>
          <div className="catalog-bar">
            <div className="h-control" />
          </div>
          <div className="h-control" />
          <ul className="border-rows">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className="border-row">
                <div
                  className="border-row-art animate-pulse bg-fill"
                  style={{ "--unit": 1 / 3 } as CSSProperties}
                />
                <div className="container-page">
                  <div className="h-12 w-40 animate-pulse bg-fill" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
