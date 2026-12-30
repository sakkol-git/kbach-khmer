import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { DocsPage, Section, code, docsMetadata, linkTo } from "../parts";

export const generateMetadata = (): Promise<Metadata> => docsMetadata("accessibility");

export default function DocsAccessibility() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.accessibility");
  return (
    <DocsPage title={nav("accessibility")} lead={t("lead")}>
      <Section id="borders">
        <ul>
          <li>{t.rich("bordersHidden", { code })}</li>
          <li>{t("bordersContrast")}</li>
          <li>{t("bordersStatic")}</li>
          <li>{t("bordersAlone")}</li>
        </ul>
      </Section>

      <Section id="icons">
        <ul>
          <li>{t("iconBeside")}</li>
          <li>{t.rich("iconAlone", { code })}</li>
          <li>{t("iconSize")}</li>
          <li>{t.rich("iconFunctional", { link: linkTo("/docs/icons#place") })}</li>
        </ul>
      </Section>

      <Section id="loaders">
        <ul>
          <li>{t("loaderBeside")}</li>
          <li>{t.rich("loaderAlone", { code })}</li>
          <li>{t("loaderMotion")}</li>
          <li>{t.rich("loaderDone", { code })}</li>
        </ul>
      </Section>
    </DocsPage>
  );
}
