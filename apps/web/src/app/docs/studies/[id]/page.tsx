import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ClaimText } from "../../../../components/ClaimText";
import { CANVAS, cx } from "../../../../components/ui";
import { drawingFill, stageTheme } from "../../../../lib/artwork";
import type { CulturalClaim } from "../../../../lib/claims";
import { STUDIES, findStudy, type Study } from "../../../../lib/studies";
import { DocsPage, Section, Table } from "../../parts";
import { StudyNotice } from "../StudyNotice";

interface Props {
  readonly params: Promise<{ readonly id: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return STUDIES.map(({ record }) => ({ id: record.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const record = findStudy((await params).id)?.record;
  return record ? { title: `${record.nameEn}, study`, description: record.summary } : {};
}

function rows({ record, asset }: Study): [string, ReactNode][] {
  const { drawing } = record;
  const size = asset.kind === "icon" ? asset.size : asset.motifSize;
  return [
    [
      "Khmer name",
      record.nameKm ? (
        <span key="km" lang="km">
          {record.nameKm}
        </span>
      ) : (
        "Not confirmed"
      ),
    ],
    ["Romanized", record.romanization || "Not confirmed"],
    ["Family", record.family],
    ["Kind", asset.kind === "icon" ? `Icon, ${asset.purpose}` : "Repeating border"],
    ["Creator", record.creator],
    ["Source", record.source],
    ["Permission", record.permissionEvidence],
    ["Reuse terms", record.reuseTerms],
    ["Cultural review", "None. No Khmer artist or specialist has checked it."],
    ["Drawing", `${drawing.width} × ${drawing.height} units, ${asset.shapes.length} shapes`],
    ["Size", `${size.min}–${size.max} px. Clear from ${record.minimumSize}`],
    ["Default color", <code key="color">{record.color}</code>],
    ["Import", <code key="import">{record.importPath}</code>],
  ];
}

export default async function StudyPage({ params }: Props) {
  const study = findStudy((await params).id);
  if (!study) notFound();
  const { record, asset, drawing } = study;
  const isBorder = asset.kind === "horizontal-border";
  return (
    <DocsPage title={record.nameEn} lead={record.summary}>
      <StudyNotice />
      <div data-theme={stageTheme(record.color)} className={cx(CANVAS, "art-theme px-6 py-8")}>
        <div
          role="img"
          aria-label={`${record.nameEn}, study drawing`}
          className={isBorder ? "h-32" : "h-56"}
          style={drawingFill(drawing, isBorder, record.color)}
        />
      </div>
      <Section id="sources" title="What the sources say">
        <ul>
          {record.culturalClaims.map((claim) => (
            <li key={claim.statement}>
              <ClaimText claim={claim as CulturalClaim} />
            </li>
          ))}
        </ul>
      </Section>
      {record.openQuestions.length > 0 ? (
        <Section id="open-questions" title="Still to check">
          <ul>
            {record.openQuestions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section id="record" title="Full record">
        <Table
          label={`Record of ${record.nameEn}`}
          columns={["Record", "Value"]}
          rows={rows(study)}
        />
        <p>
          <Link href="/docs/studies">All ornament studies</Link>
        </p>
      </Section>
    </DocsPage>
  );
}
