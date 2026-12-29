import type { Metadata } from "next";
import Link from "next/link";
import { CANVAS, cx } from "../../../components/ui";
import { stageTheme } from "../../../lib/artwork";
import { STUDIES, STUDY_FAMILIES, type Study } from "../../../lib/studies";
import { DocsPage, Section } from "../parts";
import { StudyNotice } from "./StudyNotice";

export const metadata: Metadata = {
  title: "Ornament studies",
  description: `${STUDIES.length} AI-drawn studies of named Khmer ornaments, with sources and open questions.`,
};

function StudyCard({ study: { record } }: { readonly study: Study }) {
  const isBorder = record.kind === "horizontal-border";
  return (
    <li className="min-w-0">
      <Link
        href={`/docs/studies/${record.id}`}
        className="group grid gap-2 text-small text-inherit no-underline"
      >
        <span
          data-theme={stageTheme(record.color)}
          className={cx(CANVAS, "art-theme grid h-36 place-items-center p-4")}
        >
          <span
            className={cx("w-full", isBorder ? "h-16 bg-repeat-x" : "h-full bg-no-repeat")}
            style={{
              backgroundImage: `url("/docs/studies/${record.id}/drawing.svg")`,
              backgroundPosition: isBorder ? "center top" : "center",
              backgroundSize: isBorder ? "auto 100%" : "contain",
            }}
          />
        </span>
        <span className="font-medium group-hover:underline">{record.nameEn}</span>
        <span className="text-fg-muted">
          {record.nameKm ? <span lang="km">{record.nameKm}</span> : "Khmer name not confirmed"}
        </span>
      </Link>
    </li>
  );
}

export default function DocsStudies() {
  return (
    <DocsPage
      title="Ornament studies"
      lead={`${STUDIES.length} drawings of named Khmer ornaments. Open one to read its sources, its full record and what still has to be checked.`}
    >
      <StudyNotice />
      {STUDY_FAMILIES.map(({ id, title, studies }) => (
        <Section key={id} id={id} title={title}>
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
