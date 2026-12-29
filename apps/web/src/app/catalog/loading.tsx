import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";

/** The catalog's own layout, empty, so nothing jumps when the artwork arrives. */
export default function Loading() {
  const t = useTranslations("catalog");
  return (
    <div className="pb-16" role="status">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true">
        <div className="container-page grid gap-8 pt-8 pb-12 sm:pt-12">
          <div className="h-12 w-48 animate-pulse bg-fill" />
          <div className="h-control animate-pulse bg-fill" />
        </div>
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
  );
}
