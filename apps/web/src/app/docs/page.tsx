import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { BORDER_SCHEMA_VERSION } from "kbach-khmer";
import { CodeBlock } from "../../components/CodeBlock";
import { LiveExample } from "../../components/LiveExample";
import { NOTICE } from "../../components/ui";
import { LIBRARY_VERSION } from "../../lib/version";
import { DocsPage, Section, code, linkTo } from "./parts";
import { INSTALL_COMMAND, applyLines, serverRepeatSnippet } from "../../lib/snippets";
import { publicAssetUrl } from "../../lib/api/public";
import { STUDIES } from "../../lib/studies";
import { liveSamples } from "../../lib/study-entries";

export async function generateMetadata(): Promise<Metadata> {
  const [nav, t] = await Promise.all([getTranslations("docsNav"), getTranslations("docs.start")]);
  return { title: nav("title"), description: t("description") };
}

export default function DocsStart() {
  const nav = useTranslations("docsNav");
  const t = useTranslations("docs.start");
  const fact = useTranslations("docs.fact");
  return (
    <DocsPage
      title={nav("title")}
      lead={t("lead")}
      facts={[
        [fact("package"), fact("packageValue", { version: LIBRARY_VERSION })],
        [fact("schema"), fact("schemaValue", { version: BORDER_SCHEMA_VERSION })],
        ["Node.js", fact("nodeValue")],
        [fact("modules"), fact("modulesValue")],
      ]}
    >
      <Section id="install">
        <p>{t.rich("noInstall", { link: linkTo("/catalog") })}</p>
        <p>{t("install")}</p>
        <CodeBlock code={INSTALL_COMMAND} title={t("terminal")} label={t("installLabel")} />
        <p className="text-fg-muted">{t("installNote")}</p>
      </Section>

      <Section id="quick-start">
        <p>{t.rich("first", { code })}</p>
        <LiveExample
          title="main.js"
          assign="border"
          samples={liveSamples("young-naga-border", "kbach-angkor-border", "snail-shell-border")}
          code={`renderBorder(youngNagaBorder, {\n  color: "#a3312a",\n  motifSize: 72,\n})`}
          after={applyLines("border")}
        />
        <p>{t.rich("next", { borders: linkTo("/docs/borders"), icons: linkTo("/docs/icons") })}</p>
      </Section>

      <Section id="catalog">
        <p>{t.rich("catalog", { link: linkTo("/catalog") })}</p>
        <CodeBlock
          code={serverRepeatSnippet("border", publicAssetUrl("your-asset-id"), {
            color: "#8b5e34",
            motifSize: 96,
          })}
          title="main.js"
          label={t("catalogLabel")}
        />
        <p className="text-fg-muted">{t("catalogNote")}</p>
      </Section>

      <Section id="status">
        <div className={NOTICE} role="note">
          <strong>{t("prerelease")}</strong>
          <span>{t("prereleaseText")}</span>
        </div>
        <p>{t.rich("status", { count: STUDIES.length, link: linkTo("/docs/studies") })}</p>
      </Section>
    </DocsPage>
  );
}
