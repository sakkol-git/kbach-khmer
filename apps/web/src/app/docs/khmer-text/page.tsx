import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { CodeBlock } from "../../../components/CodeBlock";
import { CANVAS, cx } from "../../../components/ui";
import { DocsPage, Section, code, docsMetadata } from "../parts";

export const generateMetadata = (): Promise<Metadata> => docsMetadata("khmerText");

/** The collection's name. Its spelling awaits the documentation lead's check. */
const SAMPLE = "ក្បាច់ខ្មែរ";

const MARK = `<html lang="en">
  <h1 lang="km">${SAMPLE}</h1>
  <p>Kbach Khmer</p>
</html>`;

const CSS = `:lang(km) {
  font-family: "Kantumruy Pro", sans-serif;
  line-height: 1.8;
  letter-spacing: 0;
}`;

export default function DocsKhmerText() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.khmerText");
  return (
    <DocsPage title={nav("khmerText")} lead={t("lead")}>
      <Section id="mark">
        <p>{t.rich("mark", { code })}</p>
        <CodeBlock code={MARK} title="index.html" label={t("markLabel")} />
      </Section>

      <Section id="spacing">
        <p>{t("spacing")}</p>
        <div className={cx(CANVAS, "px-6 py-8 text-center")}>
          <p lang="km" className="khmer-title text-title">
            {SAMPLE}
          </p>
        </div>
        <CodeBlock code={CSS} title="khmer.css" label={t("spacingLabel")} />
      </Section>

      <Section id="lines">
        <p>{t("lines")}</p>
      </Section>

      <Section id="breaks">
        <p>{t.rich("breaks", { code })}</p>
      </Section>
    </DocsPage>
  );
}
