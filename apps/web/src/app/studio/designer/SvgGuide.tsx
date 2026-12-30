import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CARD, cx } from "../../../components/ui";

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;

const sample = (name: "icon" | "border" | "pattern" | "curves" | "loader") =>
  function SampleLink(chunks: ReactNode) {
    return (
      <a href={`/samples/sample-${name}.svg`} download>
        {chunks}
      </a>
    );
  };

/** Short export guide shown beside the importer. The full guide is document 14. */
export function SvgGuide() {
  const t = useTranslations("designer.guide");
  return (
    <section id="svg-guide" className={cx(CARD, "grid scroll-mt-24 gap-3 p-4 text-small sm:p-5")}>
      <h2 className="text-subheading">{t("title")}</h2>
      <ul className="m-0 grid gap-2 pl-5">
        <li>{t.rich("artboard", { strong })}</li>
        <li>{t.rich("filled", { strong })}</li>
        <li>{t.rich("curves", { strong })}</li>
        <li>{t.rich("loaders", { strong })}</li>
        <li>{t.rich("export", { strong })}</li>
      </ul>
      <p className="m-0">
        {t.rich("samples", {
          icon: sample("icon"),
          border: sample("border"),
          pattern: sample("pattern"),
          curves: sample("curves"),
          loader: sample("loader"),
        })}
      </p>
    </section>
  );
}
