import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../components/Link";
import type { CSSProperties } from "react";
import { CANVAS, cx } from "../../../components/ui";
import { inkFill, inkTheme, shownInk } from "../../../lib/artwork";
import { STUDIES, STUDY_FAMILIES, type Study } from "../../../lib/studies";
import { DocsPage, Section } from "../parts";
import { StudyNotice } from "./StudyNotice";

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

export default function DocsStudies() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.studies");
  return (
    <DocsPage title={nav("studies")} lead={t("lead", { count: STUDIES.length })}>
      <StudyNotice />
      {STUDY_FAMILIES.map(({ id, title, studies }) => (
        <Section key={id} id={id} title={<span lang="en">{title}</span>}>
          <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-6 p-0 sm:grid-cols-3">
            {studies.map((study) => (
              <StudyCard key={study.record.id} study={study} />
            ))}
          </ul>
        </Section>
      ))}
    </DocsPage>
  );
}
