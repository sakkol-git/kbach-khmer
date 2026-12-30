import { useTranslations } from "next-intl";

/** The page's own layout, empty, while the API answers. */
export function AssetLoading() {
  const t = useTranslations("asset");
  return (
    <div role="status">
      <span className="sr-only">{t("loading")}</span>
      {/* A screen high at least, so the footer never shows here and then jumps away. */}
      <div className="asset min-h-dvh" aria-hidden="true">
        <div className="asset-top">
          <div className="art-theme art-stage bg-canvas lg:h-dvh">
            <div className="flex h-20 items-center">
              <div className="h-5 w-40 animate-pulse bg-fill" />
            </div>
            <div className="art-stage-main">
              <div className="art-border animate-pulse bg-fill" />
            </div>
          </div>
          <div className="asset-panel">
            <div className="h-12 w-48 max-w-full animate-pulse bg-fill" />
            <div className="h-10 w-full animate-pulse bg-fill" />
            <div className="h-32 w-full animate-pulse bg-fill" />
          </div>
        </div>
      </div>
    </div>
  );
}
