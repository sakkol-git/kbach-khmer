import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { CodeTabs } from "../../../components/CodeTabs";
import { LiveExample } from "../../../components/LiveExample";
import { NOTICE, cx } from "../../../components/ui";
import { patternSamples } from "../../../lib/patterns";
import { javascriptSnippet, reactSnippet, vueSnippet } from "../../../lib/snippets";
import { DocsPage, Section, code, docsMetadata, linkTo } from "../parts";

export const generateMetadata = (): Promise<Metadata> => docsMetadata("patterns");

export default function DocsPatterns() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.patterns");
  const samples = patternSamples("jasmine-net-pattern");
  const [first] = samples;
  if (!first) throw new Error("Missing pattern");
  const settings = { color: first.asset.color.default, motifSize: first.asset.motifSize.default };
  return (
    <DocsPage title={nav("patterns")} lead={t("lead")}>
      <div className={cx(NOTICE, "mb-8")} role="note">
        <strong>{t("notReviewed")}</strong>
        <span>{t("notReviewedText")}</span>
        <span>{t("version")}</span>
      </div>

      <Section id="size">
        <p>{t.rich("size", { code })}</p>
        <LiveExample
          title="pattern.js"
          samples={samples}
          assign="pattern"
          code={`renderPattern(jasmineNetPattern, {\n  color: "#3f6b54",\n  motifSize: 96,\n})`}
        />
        <p>{t.rich("border", { link: linkTo("/docs/borders") })}</p>
      </Section>

      <Section id="place">
        <p>{t("place")}</p>
        <CodeTabs
          label={t("frameworks")}
          tabs={[
            {
              id: "js",
              label: "JavaScript",
              fileName: "main.js",
              code: javascriptSnippet(first, settings),
            },
            {
              id: "vue",
              label: "Vue",
              fileName: "PagePattern.vue",
              code: vueSnippet(first, settings),
            },
            {
              id: "react",
              label: "React",
              fileName: "PagePattern.jsx",
              code: reactSnippet(first, settings),
            },
          ]}
        />
        <p>{t("text")}</p>
      </Section>

      <Section id="export">
        <p>{t.rich("export", { code })}</p>
        <LiveExample
          title="export.js"
          samples={samples}
          assign="file"
          code={`exportPatternSvg(jasmineNetPattern, {\n  color: "#8b5e34",\n  width: 480,\n  height: 240,\n  motifSize: 80,\n})`}
          after={`file.svg;      // the SVG document\nfile.fileName; // a name with the asset, revision and size`}
        />
      </Section>
    </DocsPage>
  );
}
