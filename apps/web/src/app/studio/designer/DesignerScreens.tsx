"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type ReactNode } from "react";
import { isHexColor } from "kbach-khmer";
import {
  CARD,
  COLOR_INPUT,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  INPUT_MONO,
  SEGMENT_ITEM,
  SEGMENT_TRACK,
  STATUS_ERROR,
  STATUS_SUCCESS,
  buttonClass,
  cx,
} from "../../../components/ui";
import {
  EmptyState,
  FeedbackCallout,
  ArtworkSpecimen,
  ArtworkThumb,
  SourceEvidence,
  RevisionHistory,
  RevisionSummary,
  RoleGate,
  StaleNotice,
  WorkflowStatusBadge,
  formatTime,
} from "../../../components/workflow/parts";
import {
  EMPTY_FIELDS,
  WorkflowError,
  designerAssets,
  findAsset,
  latestChangeRequest,
  latestRevision,
  submissionErrors,
  suggestId,
  type FieldErrors,
  KIND_LABEL,
  type Artwork,
  type AssetFields,
  type AssetKind,
  type Revision,
  type RevisionStatus,
  type Target,
  type WorkflowAsset,
} from "../../../lib/workflow/model";
import { GEOMETRY_SAMPLES, sampleArtwork } from "../../../lib/workflow/samples";
import { ArtworkImport } from "./ArtworkImport";
import { SvgGuide } from "./SvgGuide";
import * as store from "../../../lib/workflow/store";
import { usePinnedAsset } from "../../../lib/workflow/usePinnedAsset";

// ---------------------------------------------------------------------------
// My submissions

const NEXT_ACTION: Record<RevisionStatus, { label: string; primary: boolean }> = {
  draft: { label: "Continue draft", primary: true },
  submitted: { label: "View submitted revision", primary: false },
  "changes-requested": { label: "Address feedback", primary: true },
  approved: { label: "View approved revision", primary: false },
  published: { label: "View or start a new revision", primary: false },
  superseded: { label: "View", primary: false },
};

export function MySubmissions() {
  const state = store.useWorkflowState();
  const hydrated = store.useHydrated();
  const assets = designerAssets(state, store.actorFor("designer"));

  return (
    <RoleGate role="designer">
      <div className="grid gap-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid gap-2">
            <h1>My submissions</h1>
            <p className="text-fg-muted">
              Icons and borders you have drafted or submitted, with what to do next.
            </p>
          </div>
          <Link href="/studio/designer/new" className={buttonClass("primary")}>
            Import artwork
          </Link>
        </header>

        {!hydrated ? (
          <p className="text-fg-muted">Loading…</p>
        ) : assets.length === 0 ? (
          <EmptyState title="No submissions yet">
            <p>
              Import an SVG icon or border. You can save the draft incomplete and come back later.
            </p>
            <Link href="/studio/designer/new" className={buttonClass("primary")}>
              Import your first artwork
            </Link>
          </EmptyState>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {assets.map((asset) => {
              const revision = latestRevision(asset);
              const action = NEXT_ACTION[revision.status];
              const feedback =
                revision.status === "changes-requested" ? latestChangeRequest(asset) : undefined;
              return (
                <li key={asset.id} className={cx(CARD, "grid gap-3 p-4 sm:p-5")}>
                  <div className="flex flex-wrap items-center gap-4">
                    <ArtworkThumb revision={revision} />
                    <div className="grid min-w-0 flex-1 gap-1">
                      <h2 className="text-lg">
                        {revision.fields.nameEn ||
                          `Untitled ${KIND_LABEL[asset.kind].toLowerCase()}`}{" "}
                        <span className="font-normal text-fg-muted">
                          · revision {revision.number}
                        </span>
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                        <span>{KIND_LABEL[asset.kind]}</span>
                        <WorkflowStatusBadge status={revision.status} />
                        <span>Updated {formatTime(revision.updatedAt)}</span>
                        {asset.publishedRevision !== null &&
                        asset.publishedRevision !== revision.number ? (
                          <span>· Public: revision {asset.publishedRevision}</span>
                        ) : null}
                      </div>
                    </div>
                    <Link
                      href={`/studio/designer/${asset.id}`}
                      className={buttonClass(
                        action.primary ? "primary" : "secondary",
                        "md",
                        "max-sm:w-full",
                      )}
                    >
                      {action.label}
                      <span className="sr-only">: {revision.fields.nameEn || asset.id}</span>
                    </Link>
                  </div>
                  {feedback?.comment ? (
                    <p className="rounded-md bg-warning-subtle px-3 py-2 text-sm">
                      <strong className="text-warning-text">Reviewer: </strong>
                      {feedback.comment}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </RoleGate>
  );
}

// ---------------------------------------------------------------------------
// Draft form (new icon or working draft)

const FIELD_ORDER: (keyof FieldErrors)[] = [
  "artwork",
  "color",
  "nameEn",
  "id",
  "nameKm",
  "purpose",
  "summary",
  "culturalNotes",
  "creator",
  "source",
  "reuseTerms",
];

const FIELD_NAMES: Record<keyof FieldErrors, string> = {
  artwork: "Artwork",
  color: "Default color",
  nameEn: "Working name",
  id: "Asset ID",
  nameKm: "Khmer name",
  purpose: "Purpose",
  summary: "Description",
  culturalNotes: "Cultural notes",
  creator: "Creator",
  source: "Source",
  reuseTerms: "Reuse terms",
  reason: "Reason",
};

type Message = { kind: "success" | "error"; text: string } | null;

function TextField({
  name,
  label,
  value,
  onChange,
  error,
  help,
  required = false,
  multiline = false,
  lang,
}: {
  readonly name: keyof AssetFields | "id";
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly error: string | undefined;
  readonly help?: ReactNode;
  readonly required?: boolean;
  readonly multiline?: boolean;
  readonly lang?: string;
}) {
  const id = `field-${name}`;
  const describedBy = [help ? `${id}-help` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  const common = {
    id,
    value,
    lang,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
    "aria-required": required || undefined,
  } as const;
  return (
    <div className={FIELD}>
      <label className={FIELD_LABEL} htmlFor={id}>
        {label}{" "}
        <span className="font-normal text-fg-muted">
          {required ? "(required to submit)" : "(optional)"}
        </span>
      </label>
      {multiline ? (
        <textarea
          {...common}
          className={cx(INPUT, "min-h-20 py-2")}
          onChange={(event) => onChange(event.target.value)}
          rows={3}
        />
      ) : (
        <input {...common} className={INPUT} onChange={(event) => onChange(event.target.value)} />
      )}
      {help ? (
        <span id={`${id}-help`} className={FIELD_HELP}>
          {help}
        </span>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className={STATUS_ERROR}>
          <span aria-hidden="true">! </span>
          {error}
        </span>
      ) : null}
    </div>
  );
}

function DraftForm({
  asset,
  revision,
  onSubmitted,
}: {
  /** `undefined` for a new asset that has not been saved yet. */
  readonly asset: WorkflowAsset | undefined;
  readonly revision: Revision | undefined;
  readonly onSubmitted: (id: string, revision: number) => void;
}) {
  const ids = useId();
  const router = useRouter();
  const isNew = asset === undefined;
  const [fields, setFields] = useState<AssetFields>(revision?.fields ?? EMPTY_FIELDS);
  const [chosenKind, setChosenKind] = useState<AssetKind>("icon");
  const kind = asset?.kind ?? chosenKind;
  const [idText, setIdText] = useState(asset?.id ?? "");
  const [idEdited, setIdEdited] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<Message>(null);
  const [stale, setStale] = useState<string | null>(null);
  // Artwork before the latest replacement in this session, to undo it.
  const [previous, setPrevious] = useState<{ artwork: Artwork; color: string } | null>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const number = revision?.number ?? 1;
  const assetId = asset?.id ?? (idEdited ? idText : suggestId(fields.nameEn, kind));
  const sampleId =
    fields.artwork?.origin.type === "demo-sample" ? fields.artwork.origin.sampleId : null;

  function update(patch: Partial<AssetFields>) {
    setFields((current) => ({ ...current, ...patch }));
    setMessage(null);
  }

  function replaceArtwork(next: AssetFields) {
    if (fields.artwork && next.artwork !== fields.artwork) {
      setPrevious({ artwork: fields.artwork, color: fields.color });
    }
    setFields(next);
    setErrors((current) => {
      const rest = { ...current };
      delete rest.artwork;
      delete rest.color;
      return rest;
    });
    setMessage(null);
  }

  function target(a: WorkflowAsset): Target {
    return { assetId: a.id, revision: latestRevision(a).number, expectedVersion: a.version };
  }

  function fail(error: unknown) {
    if (error instanceof WorkflowError) {
      if (error.code === "STALE") {
        setStale(error.message);
        return;
      }
      setErrors(error.fieldErrors);
      setMessage({ kind: "error", text: error.message });
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setMessage({
      kind: "error",
      text: error instanceof Error ? error.message : "Something went wrong.",
    });
  }

  function save() {
    try {
      if (isNew) {
        store.createDraft({ id: assetId, kind, fields });
        router.replace(`/studio/designer/${assetId}?saved=1`);
        return;
      }
      store.saveDraft(target(asset), fields);
      setErrors({});
      setMessage({
        kind: "success",
        text: `Draft saved at ${formatTime(new Date().toISOString())}. Revision ${number} is still a private draft.`,
      });
    } catch (error) {
      fail(error);
    }
  }

  function submit() {
    // Check first, so nothing is created or saved while information is missing.
    const problems = submissionErrors(fields, kind);
    if (isNew && !/^demo-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(assetId)) {
      problems.id = 'Use lowercase letters, digits and hyphens, starting with "demo-".';
    }
    if (Object.keys(problems).length > 0) {
      fail(new WorkflowError("VALIDATION", "Some required information is missing.", problems));
      return;
    }
    try {
      let current = asset;
      if (current === undefined) current = store.createDraft({ id: assetId, kind, fields });
      store.submitRevision(target(current), fields);
      onSubmitted(current.id, number);
      if (isNew) router.replace(`/studio/designer/${current.id}?submitted=1`);
    } catch (error) {
      fail(error);
    }
  }

  const errorList = FIELD_ORDER.filter((key) => errors[key]);

  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {stale ? (
        <div className="lg:col-span-2">
          <StaleNotice message={stale} onRefresh={() => window.location.reload()} />
        </div>
      ) : null}

      {errorList.length > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="grid gap-2 rounded-lg border-2 border-danger bg-surface-raised px-5 py-4 lg:col-span-2"
        >
          <strong className="text-danger-text">
            <span aria-hidden="true">! </span>
            {errorList.length === 1 ? "1 thing" : `${errorList.length} things`} to fix before
            submitting. Your edits are kept.
          </strong>
          <ul className="m-0 grid gap-1 pl-5 text-sm">
            {errorList.map((key) => (
              <li key={key}>
                <a href={`#field-${key}`}>{FIELD_NAMES[key]}</a>: {errors[key]}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Artwork first: choose the file, then see the converted preview. */}
      <section className="grid min-w-0 gap-4" aria-labelledby={`${ids}-art`}>
        <h2 id={`${ids}-art`} className="text-lg">
          Artwork
        </h2>
        <ArtworkImport
          kind={kind}
          kindFixed={!isNew}
          onKindChange={(next) => {
            setChosenKind(next);
            setMessage(null);
          }}
          fields={fields}
          onFields={(next) => replaceArtwork(next)}
          error={errors.artwork}
        />
        <ArtworkSpecimen
          artwork={fields.artwork}
          color={fields.color}
          label={fields.nameEn || `Untitled ${KIND_LABEL[kind].toLowerCase()}`}
        />
        {previous ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Artwork replaced (not saved yet).</span>
            <button
              type="button"
              className={buttonClass("secondary", "sm")}
              onClick={() => {
                update({ artwork: previous.artwork, color: previous.color });
                setPrevious(null);
              }}
            >
              Restore the previous artwork
            </button>
          </div>
        ) : null}
        {fields.artwork?.origin.type === "svg-import" ? (
          <p className={FIELD_HELP}>
            Source file kept as evidence: {fields.artwork.origin.source.fileName}, SHA-256{" "}
            <code>{fields.artwork.origin.source.sha256.slice(0, 16)}…</code>
          </p>
        ) : null}
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor="field-color">
            Default color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              className={COLOR_INPUT}
              value={isHexColor(fields.color) ? fields.color.toLowerCase() : "#000000"}
              onChange={(event) => update({ color: event.target.value })}
              aria-label="Default color picker"
            />
            <input
              id="field-color"
              className={cx(INPUT_MONO, "w-32!")}
              value={fields.color}
              maxLength={7}
              onChange={(event) => update({ color: event.target.value.trim() })}
              aria-invalid={errors.color ? true : undefined}
              aria-describedby={`field-color-help${errors.color ? " field-color-error" : ""}`}
            />
          </div>
          <span id="field-color-help" className={FIELD_HELP}>
            Set from the file&apos;s fill color. Developers can choose another color when they use
            the asset.
          </span>
          {errors.color ? (
            <span id="field-color-error" className={STATUS_ERROR}>
              {errors.color}
            </span>
          ) : null}
        </div>
        {kind === "icon" ? (
          <details className="group rounded-md border border-border-subtle">
            <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 rounded-md px-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              No SVG file? Use a demonstration sample
              <span aria-hidden="true" className="text-fg-muted group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="grid gap-2 border-t border-border-subtle p-3">
              <div
                className={cx(SEGMENT_TRACK, "flex-wrap")}
                role="group"
                aria-label="Demonstration samples"
              >
                {GEOMETRY_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className={SEGMENT_ITEM}
                    aria-pressed={sampleId === sample.id}
                    onClick={() => replaceArtwork({ ...fields, artwork: sampleArtwork(sample) })}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
              <span className={FIELD_HELP}>
                Plain test shapes, not Khmer artwork. Only samples can be published in this local
                demo; imported artwork waits for the API&apos;s release step.
              </span>
            </div>
          </details>
        ) : null}
      </section>

      <section
        className={cx(CARD, "grid min-w-0 gap-5 p-4 sm:p-6")}
        aria-labelledby={`${ids}-meta`}
      >
        <h2 id={`${ids}-meta`} className="text-lg">
          {kind === "icon" ? "Names, purpose and credit" : "Names and credit"}
        </h2>
        <TextField
          name="nameEn"
          label="Working name (English)"
          required
          value={fields.nameEn}
          onChange={(nameEn) => update({ nameEn })}
          error={errors.nameEn}
        />
        {isNew ? (
          <TextField
            name="id"
            label="Asset ID"
            required
            value={assetId}
            onChange={(value) => {
              setIdEdited(true);
              setIdText(value.trim().toLowerCase());
            }}
            error={errors.id}
            help="Becomes the public URL once published. Fixed after the first save."
          />
        ) : null}
        <TextField
          name="nameKm"
          label="Khmer name"
          lang="km"
          value={fields.nameKm}
          onChange={(nameKm) => update({ nameKm })}
          error={errors.nameKm}
          help="Only a name a Khmer speaker has provided or confirmed. Never machine-translate."
        />
        {kind === "icon" ? (
          <fieldset
            className="m-0 grid min-w-0 gap-2 border-0 p-0"
            aria-describedby={errors.purpose ? "field-purpose-error" : undefined}
          >
            <legend id="field-purpose" tabIndex={-1} className={cx(FIELD_LABEL, "mb-2 p-0")}>
              Purpose <span className="font-normal text-fg-muted">(required to submit)</span>
            </legend>
            {(
              [
                [
                  "functional",
                  "Functional",
                  "Labels an action or object, like “Open”. Needs an accessible name where used.",
                ],
                [
                  "decorative",
                  "Decorative",
                  "Adds visual character only. Hidden from assistive technology.",
                ],
              ] as const
            ).map(([value, label, help]) => (
              <label
                key={value}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-border-subtle p-3 text-sm has-checked:border-fg"
              >
                <input
                  type="radio"
                  name="purpose"
                  className="mt-0.5 size-4.5 accent-accent"
                  value={value}
                  checked={fields.purpose === value}
                  onChange={() => update({ purpose: value })}
                />
                <span className="grid gap-0.5">
                  <strong>{label}</strong>
                  <span className="text-fg-muted">{help}</span>
                </span>
              </label>
            ))}
            {errors.purpose ? (
              <span id="field-purpose-error" className={STATUS_ERROR}>
                <span aria-hidden="true">! </span>
                {errors.purpose}
              </span>
            ) : null}
          </fieldset>
        ) : null}
        <TextField
          name="summary"
          label="Short description"
          multiline
          value={fields.summary}
          onChange={(summary) => update({ summary })}
          error={errors.summary}
        />
        <TextField
          name="culturalNotes"
          label="Khmer terminology and cultural notes"
          multiline
          lang="km"
          value={fields.culturalNotes}
          onChange={(culturalNotes) => update({ culturalNotes })}
          error={errors.culturalNotes}
          help="For human review: names, meanings or sources a Khmer speaker or expert has given. Leave empty rather than guess."
        />
        <TextField
          name="creator"
          label="Creator"
          required
          value={fields.creator}
          onChange={(creator) => update({ creator })}
          error={errors.creator}
          help="Who drew this artwork. Shown as the credit on the public page."
        />
        <TextField
          name="source"
          label="Source"
          required
          multiline
          value={fields.source}
          onChange={(source) => update({ source })}
          error={errors.source}
          help="The drawing or reference it comes from, or “Original drawing”."
        />
        <TextField
          name="reuseTerms"
          label="Reuse terms"
          required
          multiline
          value={fields.reuseTerms}
          onChange={(reuseTerms) => update({ reuseTerms })}
          error={errors.reuseTerms}
          help="What others may do with it. Write “Not decided” rather than inventing a license."
        />
      </section>

      {/* Actions stay in reach on small screens. */}
      <div className="sticky bottom-0 z-5 -mx-4 grid gap-2 border-t border-border-subtle bg-bg/95 px-4 py-3 backdrop-blur-sm lg:col-span-2 lg:mx-0 lg:rounded-lg lg:border lg:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" className={buttonClass("primary", "md", "max-sm:flex-1")}>
            Submit revision {number} for review
          </button>
          <button
            type="button"
            className={buttonClass("secondary", "md", "max-sm:flex-1")}
            onClick={save}
          >
            Save draft
          </button>
        </div>
        <p
          role="status"
          aria-live="polite"
          className={
            message?.kind === "error"
              ? STATUS_ERROR
              : message
                ? STATUS_SUCCESS
                : "min-h-[1.5em] text-xs text-fg-muted"
          }
        >
          {message
            ? message.text
            : "Save at any time; incomplete drafts are fine. Submitting makes this revision read-only."}
        </p>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// One asset as the designer sees it

function FieldList({ kind, revision }: { readonly kind: AssetKind; readonly revision: Revision }) {
  const { fields } = revision;
  const rows: [string, ReactNode][] = [
    ["Asset type", KIND_LABEL[kind]],
    ["Working name", fields.nameEn],
    ["Khmer name", fields.nameKm ? <span lang="km">{fields.nameKm}</span> : "Not provided"],
    ...(kind === "icon"
      ? ([
          [
            "Purpose",
            fields.purpose === ""
              ? "Not chosen"
              : fields.purpose === "functional"
                ? "Functional"
                : "Decorative",
          ],
        ] as [string, ReactNode][])
      : []),
    ["Description", fields.summary || "None"],
    [
      "Cultural notes",
      fields.culturalNotes ? <span lang="km">{fields.culturalNotes}</span> : "None given",
    ],
    ["Creator", fields.creator],
    ["Source", fields.source],
    ["Reuse terms", fields.reuseTerms],
    ["Default color", <code key="c">{fields.color}</code>],
  ];
  return (
    <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(8rem,auto)_1fr] sm:gap-y-3 [&_dd]:m-0 [&_dd]:mb-2 [&_dd]:whitespace-pre-wrap sm:[&_dd]:mb-0 [&_dt]:text-fg-muted">
      {rows.map(([term, value]) => (
        <div key={term} className="contents">
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RevisionDetails({
  asset,
  revision,
}: {
  readonly asset: Pick<WorkflowAsset, "id" | "kind">;
  readonly revision: Revision;
}) {
  const { artwork } = revision.fields;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="grid min-w-0 gap-6">
        <ArtworkSpecimen
          artwork={artwork}
          color={revision.fields.color}
          label={revision.fields.nameEn}
        />
        {artwork?.origin.type === "svg-import" ? (
          <SourceEvidence source={artwork.origin.source} />
        ) : null}
      </div>
      <section className={cx(CARD, "grid gap-4 p-4 sm:p-6")} aria-label="Metadata and provenance">
        <FieldList kind={asset.kind} revision={revision} />
      </section>
    </div>
  );
}

export function NewAsset() {
  return (
    <RoleGate role="designer">
      <div className="grid gap-6">
        <nav aria-label="Breadcrumb" className="text-sm">
          <Link href="/studio/designer">My submissions</Link>
        </nav>
        <header className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex">
              <WorkflowStatusBadge status="draft" />
            </span>
          </div>
          <h1 className="text-3xl">
            Import artwork <span className="font-normal text-fg-muted">· revision 1</span>
          </h1>
          <p className="text-sm">
            Choose an SVG file, check the preview, complete the details, then save a draft or submit
            it for review. Nothing is saved until you do.
          </p>
        </header>
        <DraftForm asset={undefined} revision={undefined} onSubmitted={() => undefined} />
        <SvgGuide />
      </div>
    </RoleGate>
  );
}

export function DesignerAsset({
  id,
  flash,
}: {
  readonly id: string;
  readonly flash: "saved" | "submitted" | null;
}) {
  const { ready, asset, stale, refresh } = usePinnedAsset(id);
  const [submitted, setSubmitted] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!ready) return <p className="text-fg-muted">Loading…</p>;
  if (!asset || findAsset(store.readState(), id) === undefined) {
    return (
      <RoleGate role="designer">
        <EmptyState title="Submission not found">
          <p>It may have been deleted from this browser.</p>
          <Link href="/studio/designer" className={buttonClass("primary")}>
            My submissions
          </Link>
        </EmptyState>
      </RoleGate>
    );
  }

  const revision = latestRevision(asset);
  const feedback = latestChangeRequest(asset);
  // Feedback is relevant while the designer is answering it.
  const showFeedback =
    feedback !== undefined &&
    (revision.status === "changes-requested" ||
      (revision.status === "draft" && feedback.revision === revision.number - 1));

  function startNext() {
    setActionError(null);
    try {
      store.startRevision({
        assetId: id,
        revision: revision.number,
        expectedVersion: asset!.version,
      });
      refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not start a new revision.");
    }
  }

  const justSubmitted =
    submitted ??
    (flash === "submitted" && revision.status === "submitted" ? revision.number : null);

  return (
    <RoleGate role="designer">
      <div className="grid gap-6">
        <nav aria-label="Breadcrumb" className="text-sm">
          <Link href="/studio/designer">My submissions</Link>
        </nav>
        <RevisionSummary asset={asset} revision={revision}>
          {asset.publishedRevision !== null && asset.publishedRevision !== revision.number ? (
            <p className="text-sm text-fg-muted">
              Visitors still see revision {asset.publishedRevision} until this one is approved and
              published. <Link href={`/assets/${asset.id}`}>View public page</Link>
            </p>
          ) : null}
        </RevisionSummary>

        {stale ? (
          <StaleNotice
            message="Someone acted on this submission in another window."
            onRefresh={refresh}
          />
        ) : null}

        {justSubmitted !== null ? (
          <p
            role="status"
            className="rounded-lg border border-success-text bg-success-subtle px-4 py-3 text-sm"
          >
            <strong>✓ Revision {justSubmitted} submitted.</strong> Status: awaiting review. Next: a
            reviewer requests changes or approves it. This revision is now read-only.
          </p>
        ) : flash === "saved" && revision.status === "draft" ? (
          <p
            role="status"
            className="rounded-lg border border-success-text bg-success-subtle px-4 py-3 text-sm"
          >
            ✓ Draft saved. It stays private until you submit it.
          </p>
        ) : null}

        {showFeedback && feedback ? <FeedbackCallout event={feedback} /> : null}

        {revision.status === "draft" ? (
          <>
            <DraftForm
              key={`${revision.number}`}
              asset={asset}
              revision={revision}
              onSubmitted={(_, number) => {
                setSubmitted(number);
                refresh();
                window.scrollTo({ top: 0 });
              }}
            />
            <SvgGuide />
          </>
        ) : (
          <>
            {revision.status === "changes-requested" || revision.status === "published" ? (
              <div className={cx(CARD, "grid gap-2 p-4 sm:p-5")}>
                <button
                  type="button"
                  className={buttonClass("primary", "md", "w-fit")}
                  onClick={startNext}
                >
                  {revision.status === "changes-requested"
                    ? `Address feedback in revision ${revision.number + 1}`
                    : `Start revision ${revision.number + 1}`}
                </button>
                <p className={FIELD_HELP}>
                  Copies revision {revision.number} into a new draft. Revision {revision.number}
                  {revision.status === "published"
                    ? " stays public until the new one is published."
                    : " and the reviewer's comment are kept."}
                </p>
                {actionError ? <p className={STATUS_ERROR}>{actionError}</p> : null}
              </div>
            ) : (
              <p className="text-sm text-fg-muted">
                <span aria-hidden="true">🔒 </span>Revision {revision.number} is read-only while it
                is {revision.status === "submitted" ? "awaiting review" : "waiting for publication"}
                .
              </p>
            )}
            <RevisionDetails asset={asset} revision={revision} />
          </>
        )}

        <RevisionHistory events={asset.history} />
      </div>
    </RoleGate>
  );
}
