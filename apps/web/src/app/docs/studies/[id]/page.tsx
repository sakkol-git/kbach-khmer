import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../../components/Link";
import { notFound } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { ClaimText } from "../../../../components/ClaimText";
import { OriginalText } from "../../../../components/OriginalText";
import { CANVAS, buttonClass, cx } from "../../../../components/ui";
import { drawingFill, inkFill, inkTheme, shownInk } from "../../../../lib/artwork";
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
  if (!record) return {};
  const t = await getTranslations("docs.study");
  return { title: t("title", { name: record.nameEn }), description: record.summary };
}

const original = (text: string) => <OriginalText>{text}</OriginalText>;

type Text = Awaited<ReturnType<typeof getTranslations<"docs.study">>>;

function rows({ record, asset }: Study, t: Text): [string, ReactNode][] {
  const { drawing } = record;
  const size = asset.kind === "icon" ? asset.size : asset.motifSize;
  return [
    [
      t("row.nameKm"),
      record.nameKm ? (
        <span key="km" lang="km">
          {record.nameKm}
        </span>
      ) : (
        t("notConfirmed")
      ),
    ],
    [t("row.romanized"), record.romanization || t("notConfirmed")],
    [t("row.family"), original(record.family)],
    [t("row.kind"), t(`kind.${asset.kind === "icon" ? asset.purpose : "border"}`)],
    [t("row.creator"), original(record.creator)],
    [t("row.source"), original(record.source)],
    [t("row.permission"), original(record.permissionEvidence)],
    [t("row.reuseTerms"), original(record.reuseTerms)],
    [t("row.review"), t("noReview")],
    [
      t("row.drawing"),
      t("drawingValue", {
        width: drawing.width,
        height: drawing.height,
        shapes: asset.shapes.length,
      }),
    ],
    [t("row.size"), t("sizeValue", { min: size.min, max: size.max, clear: record.minimumSize })],
    [
      t("row.color"),
      <code translate="no" key="color">
        {record.color}
      </code>,
    ],
    [
      t("row.import"),
      <code translate="no" key="import">
        {record.importPath}
      </code>,
    ],
  ];
}

export default async function StudyPage({ params }: Props) {
  const study = findStudy((await params).id);
  if (!study) notFound();
  const { record, asset, drawing } = study;
  const t = await getTranslations("docs.study");
  const isBorder = asset.kind === "horizontal-border";
  return (
    <DocsPage title={original(record.nameEn)} lead={original(record.summary)}>
      <StudyNotice />
      <div
        data-theme={inkTheme(record.color)}
        className={cx(CANVAS, "art-theme px-6 py-8")}
        style={{ "--art-ink": shownInk(record.color) } as CSSProperties}
      >
        <div
          role="img"
          aria-label={t("drawing", { name: record.nameEn })}
          className={isBorder ? "h-32" : "h-56"}
          style={inkFill(drawingFill(drawing, isBorder ? "row" : "once", record.color))}
        />
      </div>
      <p className="mt-6 mb-12">
        <Link href={`/assets/${record.id}`} className={buttonClass("primary")}>
          {t("customize")}
        </Link>
      </p>
      <Section id="sources" title={t("sources")}>
        <ul>
          {record.culturalClaims.map((claim) => (
            <li key={claim.statement}>
              <ClaimText claim={claim as CulturalClaim} />
            </li>
          ))}
        </ul>
      </Section>
      {record.openQuestions.length > 0 ? (
        <Section id="open-questions" title={t("openQuestions")}>
          <ul>
            {record.openQuestions.map((question) => (
              <li key={question}>{original(question)}</li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section id="record" title={t("record")}>
        <Table
          label={t("recordOf", { name: record.nameEn })}
          columns={[t("recordColumn"), t("valueColumn")]}
          rows={rows(study, t)}
        />
        <p>
          <Link href="/docs/studies">{t("all")}</Link>
        </p>
      </Section>
    </DocsPage>
  );
}
