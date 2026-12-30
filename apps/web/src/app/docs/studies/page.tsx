import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../components/Link";
import { Suspense, type CSSProperties } from "react";
import { ClientMessages } from "../../../components/ClientMessages";
import { CANVAS, cx } from "../../../components/ui";
import { inkFill, inkTheme, shownInk } from "../../../lib/artwork";
import { CATEGORY_WORDS } from "../../../lib/catalog";
import { STUDIES, STUDY_FAMILIES, type Study } from "../../../lib/studies";
import { DocsPage, Section } from "../parts";
import { StudyNotice } from "./StudyNotice";
import { StudyMatch, StudySearch, StudySearchFromParams } from "./StudySearch";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: t("docsNav.page.studies"),
    description: t("docs.studies.description", { count: STUDIES.length }),
  };
}

function StudyCard({ study: { record } }: { readonly study: Study }) {
  const t = useTranslations("docs.studies");
  const isBorder = record.kind === "horizontal-border";
  return (
    <li className="min-w-0">
      <Link
        href={`/docs/studies/${record.id}`}
        className="group grid gap-2 text-small text-inherit no-underline"
      >
        <span
          data-theme={inkTheme(record.color)}
          style={{ "--art-ink": shownInk(record.color) } as CSSProperties}
          className={cx(CANVAS, "art-theme grid h-36 place-items-center p-4")}
        >
          <span
            className={cx("w-full", isBorder ? "h-16" : "h-full")}
            style={inkFill({
              backgroundImage: `url("/docs/studies/${record.id}/drawing.svg")`,
              backgroundRepeat: isBorder ? "repeat-x" : "no-repeat",
              backgroundPosition: isBorder ? "center top" : "center",
              backgroundSize: isBorder ? "auto 100%" : "contain",
            })}
          />
        </span>
        <span lang="en" className="font-medium group-hover:underline">
          {record.nameEn}
        </span>
        <span className="text-fg-muted">
          {record.nameKm ? <span lang="km">{record.nameKm}</span> : t("noKhmerName")}
        </span>
      </Link>
    </li>
  );
}

/** What a search can find a study by. */
const FAMILIES = STUDY_FAMILIES.map((family) => ({
  ...family,
  texts: family.studies.map(({ record }) =>
    [
      record.id,
      record.nameEn,
      // The Khmer word for the category comes last and joins the name, as people type them.
      CATEGORY_WORDS[record.kind === "horizontal-border" ? "border" : "icon"].join(" ") +
        (record.nameKm ?? ""),
      record.romanization,
      ...record.aliases,
      family.title,
    ].join(" "),
  ),
}));
const TEXTS = FAMILIES.flatMap(({ texts }) => texts);

export default function DocsStudies() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.studies");
  const families = FAMILIES.map(({ id, title, studies, texts }) => (
    <StudyMatch key={id} texts={texts}>
      <Section id={id} title={<span lang="en">{title}</span>}>
        <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-6 p-0 sm:grid-cols-3">
          {studies.map((study, i) => (
            <StudyMatch key={study.record.id} texts={texts.slice(i, i + 1)}>
              <StudyCard study={study} />
            </StudyMatch>
          ))}
        </ul>
      </Section>
    </StudyMatch>
  ));
  return (
    <DocsPage title={nav("studies")} lead={t("lead", { count: STUDIES.length })}>
      <StudyNotice />
      <ClientMessages also={["docsNav", "catalog"]}>
        <Suspense fallback={<StudySearch texts={TEXTS}>{families}</StudySearch>}>
          <StudySearchFromParams texts={TEXTS}>{families}</StudySearchFromParams>
        </Suspense>
      </ClientMessages>
    </DocsPage>
  );
}
