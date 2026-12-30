"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../../components/Link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { isHexColor } from "kbach-khmer";
import {
  CARD,
  COLOR_INPUT,
  FIELD,
  FIELD_HELP,
  FIELD_LABEL,
  INPUT,
  INPUT_MONO,
  SELECT,
  STATUS_ERROR,
  STATUS_SUCCESS,
  buttonClass,
  cx,
} from "../../../components/ui";
import {
  ArtworkSpecimen,
  ChangedElsewhere,
  EmptyState,
  FeedbackCallout,
  LoadingState,
  RefreshControl,
  RevisionHistory,
  RevisionSummary,
  ServiceError,
  SourceEvidence,
  WorkRow,
} from "../../../components/workflow/parts";
import { ErrorText } from "../../../components/ErrorText";
import { OriginalText } from "../../../components/OriginalText";
import { FailureText, ProblemText, useTime, type Failure } from "../../../components/workflow/text";
import { Pagination } from "../../../components/Pagination";
import { ClaimText } from "../../../components/ClaimText";
import { useStudio } from "../../../components/workflow/StudioGate";
import { applicationsApi, type ApiError } from "../../../lib/api/client";
import { isBlankClaim, type CulturalClaim } from "../../../lib/claims";
import { useHydrated } from "../../../lib/useHydrated";
import { sameFields, withServerArtwork } from "../../../lib/workflow/importArtwork";
import {
  EMPTY_FIELDS,
  getRevision,
  submissionIssues,
  REVISION_STATUSES,
  latestChangeRequest,
  statusKey,
  latestRevision,
  ASSET_KINDS,
  problemsOf,
  suggestId,
  targetOf,
  type Application,
  type Artwork,
  type AssetFields,
  type AssetKind,
  type ClaimField,
  type CulturalReview,
  type FieldErrors,
  type Revision,
  type RevisionStatus,
} from "../../../lib/workflow/model";
import { clearUnsaved, keepUnsaved, readUnsaved } from "../../../lib/workflow/recovery";
import { useApplication, useResource } from "../../../lib/workflow/useApi";
import { performWrite } from "../../../lib/workflow/write";
import { ArtworkImport } from "./ArtworkImport";
import { ClaimsEditor } from "./ClaimsEditor";
import { SvgGuide } from "./SvgGuide";
import { TextField } from "./TextField";

// ---------------------------------------------------------------------------
// Submissions list

/** The designer acts next on these; the others are only viewed. */
const DESIGNER_ACTS: readonly RevisionStatus[] = ["draft", "changes-requested"];

const PAGE_SIZE = 20;

export function MySubmissions() {
  const t = useTranslations("designer");
  const studio = useTranslations("studio");
  const workflow = useTranslations("workflow");
  const time = useTime();
  const ids = useId();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<AssetKind | "">("");
  const [status, setStatus] = useState<RevisionStatus | "">("");
  const [page, setPage] = useState(0);
  const key = JSON.stringify({ search, kind, status, page });
  const list = useResource(key, (signal) =>
    applicationsApi.list(
      {
        q: search,
        kind: kind || undefined,
        status: status || undefined,
        page,
        size: PAGE_SIZE,
      },
      signal,
    ),
  );
  const filtered = search !== "" || kind !== "" || status !== "";

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-2">
          <h1 className="text-heading">{t("list.title")}</h1>
          <p className="text-fg-muted">{t("list.text")}</p>
        </div>
        <Link href="/studio/designer/new" className={buttonClass("primary")}>
          {studio("upload")}
        </Link>
      </header>

      <form
        className={cx(CARD, "grid gap-4 p-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end")}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(query.trim());
          setPage(0);
        }}
      >
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${ids}-q`}>
            {t("list.search")}
          </label>
          <input
            id={`${ids}-q`}
            className={INPUT}
            type="search"
            value={query}
            maxLength={100}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("list.placeholder")}
          />
        </div>
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${ids}-kind`}>
            {workflow("filter.label")}
          </label>
          <select
            id={`${ids}-kind`}
            className={SELECT}
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as AssetKind | "");
              setPage(0);
            }}
          >
            <option value="">{workflow("filter.all")}</option>
            {ASSET_KINDS.map((value) => (
              <option key={value} value={value}>
                {workflow(`filter.${value}`)}
              </option>
            ))}
          </select>
        </div>
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${ids}-status`}>
            {t("list.status")}
          </label>
          <select
            id={`${ids}-status`}
            className={SELECT}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as RevisionStatus | "");
              setPage(0);
            }}
          >
            <option value="">{t("list.anyStatus")}</option>
            {REVISION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {workflow(`status.${value}`)}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonClass("secondary")}>
          {t("list.search")}
        </button>
      </form>

      {list.status === "loading" ? (
        <LoadingState of="submissions" />
      ) : list.status === "error" ? (
        <ServiceError error={list.error} onRetry={list.refresh} of="submissions" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Pagination
              label={t("list.pages")}
              className="flex-1"
              page={list.data.page}
              size={list.data.size}
              totalPages={list.data.totalPages}
              totalItems={list.data.totalItems}
              unit="submissions"
              onPage={setPage}
            />
            <RefreshControl
              refreshing={list.refreshing}
              refreshError={list.refreshError}
              onRefresh={list.refresh}
            />
          </div>
          {list.data.items.length === 0 ? (
            filtered ? (
              <EmptyState title={t("list.noMatch")}>
                <p>{t("list.noMatchText")}</p>
                <button
                  type="button"
                  className={buttonClass("secondary")}
                  onClick={() => {
                    setQuery("");
                    setSearch("");
                    setKind("");
                    setStatus("");
                    setPage(0);
                  }}
                >
                  {t("list.clear")}
                </button>
              </EmptyState>
            ) : (
              <EmptyState title={t("list.empty")}>
                <p>{t("list.emptyText")}</p>
                <Link href="/studio/designer/new" className={buttonClass("primary")}>
                  {t("list.first")}
                </Link>
              </EmptyState>
            )
          ) : (
            <ul className="m-0 grid list-none gap-3 p-0">
              {list.data.items.map((row) => (
                <WorkRow
                  key={row.id}
                  row={row}
                  href={`/studio/designer/${row.id}`}
                  action={t(`action.${row.status}`)}
                  primary={DESIGNER_ACTS.includes(row.status)}
                  note={
                    <>
                      <span>{workflow("time.updated", { time: time(row.updatedAt) })}</span>
                      {row.publishedRevision !== null && row.publishedRevision !== row.revision ? (
                        <span>· {t("list.public", { number: row.publishedRevision })}</span>
                      ) : null}
                    </>
                  }
                />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Draft form (new asset or working draft)

type FormField = Exclude<keyof FieldErrors, ClaimField>;

const FIELD_ORDER: FormField[] = [
  "artwork",
  "color",
  "nameEn",
  "id",
  "kind",
  "nameKm",
  "purpose",
  "summary",
  "culturalClaims",
  "creator",
  "source",
  "reuseTerms",
  "permissionEvidence",
];

const CLAIM_PARTS: readonly string[] = [
  "kind",
  "statement",
  "source",
  "scope",
] satisfies (keyof CulturalClaim)[];

/** A problem and what names it: a form field, or one part of one claim. */
type ListedError =
  | { readonly key: FormField }
  | {
      readonly key: ClaimField;
      readonly claim: { readonly number: string; readonly part: keyof CulturalClaim };
    };

/** Every problem in the order of the form. */
function listedErrors(errors: FieldErrors): ListedError[] {
  return FIELD_ORDER.flatMap((field) => [
    ...(errors[field] ? [{ key: field }] : []),
    ...(field === "culturalClaims" ? claimErrors(errors) : []),
  ]);
}

function claimErrors(errors: FieldErrors) {
  return (Object.keys(errors) as ClaimField[]).flatMap((key) => {
    const [field, number, part] = key.split(".");
    return field === "culturalClaims" && number && part && CLAIM_PARTS.includes(part) && errors[key]
      ? [{ key, claim: { number, part: part as keyof CulturalClaim } }]
      : [];
  });
}

type Message =
  | { readonly kind: "created"; readonly at: string }
  /** `afterDrop`: the connection failed, but the record shows the save. */
  | { readonly kind: "saved"; readonly at: string; readonly afterDrop: boolean }
  | { readonly kind: "restored" }
  | { readonly kind: "refused"; readonly error: ApiError }
  | { readonly kind: "failed"; readonly action: "save" | "submit"; readonly failure: Failure };

function DraftMessage({ of, revision }: { readonly of: Message; readonly revision: number }) {
  const t = useTranslations("designer.message");
  const time = useTime();
  switch (of.kind) {
    case "created":
      return t("created", { time: time(of.at) });
    case "saved":
      return (
        <>
          {of.afterDrop ? `${t("savedAfterDrop")} ` : null}
          {t("saved", { time: time(of.at), number: revision })}
        </>
      );
    case "restored":
      return t("restored");
    case "refused":
      return <ErrorText error={of.error} />;
    case "failed":
      return (
        <>
          {t(of.failure.kind === "stale" ? `${of.action}Stale` : `${of.action}Failed`)}{" "}
          <FailureText of={of.failure} />
        </>
      );
  }
}

/** Browser-only recovery copy of this form's input. */
function recoveryScope(app: Application | undefined, revision: number, memberId?: string): string {
  const draft = app ? `${app.id}/r${revision}` : "new";
  return memberId ? `member:${memberId}:${draft}` : draft;
}

function DraftForm({
  app,
  revision,
  onCreated,
  onSaved,
  onSubmitted,
  onStale,
}: {
  /** `undefined` for a new asset that has not been saved yet. */
  readonly app: Application | undefined;
  readonly revision: Revision | undefined;
  /** The API created the asset (first save). */
  readonly onCreated: (app: Application) => void;
  /** The API saved the draft; `app` is its answer. */
  readonly onSaved: (app: Application) => void;
  readonly onSubmitted: (app: Application) => void;
  /** The record changed elsewhere; the parent offers to load it. */
  readonly onStale: (app: Application | null) => void;
}) {
  const t = useTranslations("designer");
  const workflow = useTranslations("workflow");
  const time = useTime();
  const ids = useId();
  const isNew = app === undefined;
  const number = revision?.number ?? 1;
  const memberId = useStudio().member?.id;
  const scope = recoveryScope(app, number, memberId);
  // Input kept in this browser after an earlier failed save, offered back once.
  const [recovered, setRecovered] = useState(() => {
    const kept = readUnsaved(scope);
    if (!kept) return null;
    if (revision && kept.revision !== revision.number) return null;
    if (revision && kept.savedAt <= revision.updatedAt) return null;
    if (revision && sameFields(kept.fields, revision.fields)) return null;
    return kept;
  });
  // The input, plus the artwork before the latest replacement (to undo it).
  const [draft, setDraft] = useState<{
    fields: AssetFields;
    previous: { artwork: Artwork; color: string } | null;
  }>({ fields: revision?.fields ?? EMPTY_FIELDS, previous: null });
  const { fields, previous } = draft;
  const [chosenKind, setChosenKind] = useState<AssetKind>(recovered?.kind ?? "icon");
  const kind = app?.kind ?? chosenKind;
  const [idText, setIdText] = useState("");
  const [idEdited, setIdEdited] = useState(false);
  const [step, setStep] = useState(0);
  const stepsRef = useRef<HTMLElement>(null);
  function moveTo(index: number) {
    setStep(index);
    requestAnimationFrame(() => stepsRef.current?.focus());
  }
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<Message | null>(null);
  const [pending, setPending] = useState<"save" | "submit" | null>(null);
  const [importing, setImporting] = useState(false);
  // Blocks a second click before React re-renders the disabled buttons.
  const busy = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const assetId = app?.id ?? (idEdited ? idText : suggestId(fields.nameEn, kind));

  // The API drops claims without any text, so they are not unsaved work.
  const culturalClaims = fields.culturalClaims.filter((claim) => !isBlankClaim(claim));
  const dirty =
    !sameFields({ ...fields, culturalClaims }, revision?.fields ?? EMPTY_FIELDS) ||
    (isNew && (idEdited || kind !== "icon"));
  const leaveText = t("form.leave");
  useEffect(() => {
    if (!dirty && !importing) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function confirmLeave(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.button !== 0
      )
        return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !link ||
        link.hasAttribute("download") ||
        link.target === "_blank" ||
        link.pathname === location.pathname
      )
        return;
      if (!window.confirm(leaveText)) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", confirmLeave, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", confirmLeave, true);
    };
  }, [dirty, importing, leaveText]);

  useEffect(() => {
    // The server can revoke a membership or expire a session while the designer edits.
    // Keep a tab-scoped recovery copy before a session change unmounts the form.
    if (memberId) {
      if (recovered) return;
      if (dirty) keepUnsaved(scope, { kind, id: assetId, revision: number, fields });
      else clearUnsaved(scope);
      return;
    }
    if (!dirty) return;
    function recoverOnBack() {
      keepUnsaved(scope, { kind, id: assetId, revision: number, fields });
    }
    window.addEventListener("popstate", recoverOnBack);
    return () => window.removeEventListener("popstate", recoverOnBack);
  }, [dirty, scope, kind, assetId, number, fields, memberId, recovered]);

  function update(patch: Partial<AssetFields>) {
    setErrors((current) => {
      const remaining = { ...current };
      for (const key of Object.keys(patch) as (keyof AssetFields)[]) delete remaining[key];
      if (patch.culturalClaims) {
        // Keep the problems of the parts that did not change.
        for (const { key } of claimErrors(current)) {
          const [, number, part] = key.split(".");
          const at = (claims: readonly CulturalClaim[]) =>
            claims[Number(number) - 1]?.[part as keyof CulturalClaim];
          if (at(patch.culturalClaims) !== at(fields.culturalClaims)) delete remaining[key];
        }
      }
      if (patch.nameEn && !idEdited) delete remaining.id;
      return remaining;
    });
    setDraft((current) => ({ ...current, fields: { ...current.fields, ...patch } }));
    setMessage(null);
  }

  // Called when the API has converted a file; uses the input as it is then.
  function replaceArtwork(artwork: Artwork, color: string) {
    setDraft((current) => ({
      fields: withServerArtwork(current.fields, artwork, color),
      previous: current.fields.artwork
        ? { artwork: current.fields.artwork, color: current.fields.color }
        : current.previous,
    }));
    setErrors((current) => {
      const rest = { ...current };
      delete rest.artwork;
      delete rest.color;
      return rest;
    });
    setMessage(null);
  }

  function keepCopy() {
    keepUnsaved(scope, { kind, id: assetId, revision: number, fields });
  }

  /** Report a failed write without losing anything typed. */
  function fail(failure: Failure, action: "save" | "submit") {
    keepCopy();
    if (failure.kind === "stale") onStale(failure.current);
    if (failure.kind === "rejected" && failure.error.code === "VALIDATION") {
      const fieldErrors: FieldErrors = problemsOf(failure.error);
      setErrors(fieldErrors);
      setMessage({ kind: "refused", error: failure.error });
      if (listedErrors(fieldErrors).length > 0) {
        requestAnimationFrame(() => summaryRef.current?.focus());
      }
      return;
    }
    setMessage({ kind: "failed", action, failure });
  }

  async function createFirst(): Promise<Application | null> {
    const result = await performWrite(() => applicationsApi.create({ id: assetId, kind, fields }), {
      id: assetId,
      expectedVersion: null,
      applied: (found) => found.kind === kind && found.currentRevision === 1,
    });
    if (result.kind !== "done") {
      fail(result, "save");
      return null;
    }
    clearUnsaved(recoveryScope(undefined, number, memberId));
    onCreated(result.app);
    return result.app;
  }

  async function save() {
    if (busy.current || importing) return;
    if (isNew && !assetId) {
      setErrors({ id: { issue: "idEmpty" } });
      setStep(1);
      requestAnimationFrame(() => document.getElementById("field-nameEn")?.focus());
      return;
    }
    busy.current = true;
    setPending("save");
    setMessage(null);
    try {
      if (isNew) {
        const created = await createFirst();
        if (created) {
          setErrors({});
          setMessage({ kind: "created", at: created.updatedAt });
        }
        return;
      }
      const result = await performWrite(
        () => applicationsApi.saveDraft(targetOf(app, number), fields),
        {
          id: app.id,
          expectedVersion: app.version,
          applied: (found) =>
            found.version === app.version + 1 &&
            found.history.at(-1)?.kind === "saved" &&
            found.history.at(-1)?.revision === number,
        },
      );
      if (result.kind !== "done") {
        fail(result, "save");
        return;
      }
      clearUnsaved(scope);
      setErrors({});
      onSaved(result.app);
      setMessage({
        kind: "saved",
        at: result.app.updatedAt,
        afterDrop: result.confirmedAfterError,
      });
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  async function submit() {
    if (busy.current || importing) return;
    const issues = submissionIssues(kind, assetId, fields);
    if (Object.keys(issues).length) {
      keepCopy();
      setErrors(issues);
      setMessage(null);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    busy.current = true;
    setPending("submit");
    setMessage(null);
    try {
      let current = app;
      if (current === undefined) {
        current = (await createFirst()) ?? undefined;
        if (current === undefined) return;
      }
      const base = current;
      const result = await performWrite(
        () => applicationsApi.submit(targetOf(base, number), fields),
        {
          id: base.id,
          expectedVersion: base.version,
          applied: (found) =>
            found.currentRevision === number && latestRevision(found).status === "submitted",
        },
      );
      if (result.kind !== "done") {
        fail(result, "submit");
        return;
      }
      clearUnsaved(scope);
      clearUnsaved(recoveryScope(base, number, memberId));
      setErrors({});
      onSubmitted(result.app);
    } finally {
      busy.current = false;
      setPending(null);
    }
  }

  const errorList = listedErrors(errors);
  const disabled = pending !== null || importing;

  return (
    <form
      className="mx-auto grid w-full max-w-form grid-cols-[minmax(0,1fr)] items-start gap-5"
      noValidate
      aria-busy={pending !== null}
      onSubmit={(event) => {
        event.preventDefault();
        if (disabled) return;
        if (step < 2) moveTo(step + 1);
        else void submit();
      }}
    >
      <nav
        aria-label={t("form.steps")}
        ref={stepsRef}
        tabIndex={-1}
        className="grid grid-cols-3 border-b border-border"
      >
        {(["artwork", "details", "review"] as const).map((title, index) => (
          <button
            type="button"
            key={title}
            disabled={disabled}
            className="tab-line px-1"
            aria-current={step === index ? "step" : undefined}
            onClick={() => moveTo(index)}
          >
            {index + 1}. {t(`form.step.${title}`)}
          </button>
        ))}
      </nav>
      {recovered ? (
        <div
          role="note"
          className="grid gap-2 rounded-panel border border-warning-border bg-warning-subtle px-4 py-3 text-small"
        >
          <strong className="text-warning-text">{t("recovered.title")}</strong>
          <span>{t("recovered.text", { time: time(recovered.savedAt) })}</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={buttonClass("primary", "compact")}
              onClick={() => {
                setDraft({ fields: recovered.fields, previous: null });
                if (isNew) {
                  setChosenKind(recovered.kind);
                  if (recovered.id) {
                    setIdText(recovered.id);
                    setIdEdited(true);
                  }
                }
                setRecovered(null);
                setMessage({ kind: "restored" });
              }}
            >
              {t("recovered.restore")}
            </button>
            <button
              type="button"
              className={buttonClass("ghost", "compact")}
              onClick={() => {
                clearUnsaved(scope);
                setRecovered(null);
              }}
            >
              {t("recovered.discard")}
            </button>
          </div>
        </div>
      ) : null}

      {errorList.length > 0 ? (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="grid gap-2 rounded-panel border border-danger bg-surface-raised px-5 py-4"
        >
          <strong className="text-danger-text">
            <span aria-hidden="true">! </span>
            {t("form.problems", { count: errorList.length })}
          </strong>
          <ul className="m-0 grid gap-1 pl-5 text-small">
            {errorList.map(({ key, ...listed }) => (
              <li key={key}>
                <a
                  href={`#field-${key}`}
                  onClick={(event) => {
                    event.preventDefault();
                    setStep(["kind", "artwork", "color"].includes(key) ? 0 : 1);
                    requestAnimationFrame(() =>
                      document
                        .getElementById("field-" + (key === "kind" ? "artwork" : key))
                        ?.focus(),
                    );
                  }}
                >
                  {"claim" in listed
                    ? t(`form.claimPart.${listed.claim.part}`, { number: listed.claim.number })
                    : workflow(`field.${key as FormField}`)}
                </a>
                : {errors[key] ? <ProblemText of={errors[key]} /> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Artwork first: choose the file, then see the converted preview. */}
      <section
        className={step === 0 ? "grid min-w-0 gap-4" : "hidden"}
        aria-labelledby={`${ids}-art`}
      >
        <h2 id={`${ids}-art`} className="sr-only">
          {t("form.step.artwork")}
        </h2>
        <ArtworkImport
          kind={kind}
          kindFixed={!isNew}
          onKindChange={(next) => {
            setChosenKind(next);
            setMessage(null);
          }}
          fields={fields}
          onArtwork={replaceArtwork}
          onBusy={setImporting}
          error={errors.artwork ?? errors.kind}
        />
        <ArtworkSpecimen
          artwork={fields.artwork}
          color={fields.color}
          label={fields.nameEn || workflow(`unnamed.${kind}`)}
        />
        {previous ? (
          <div className="flex flex-wrap items-center gap-3 text-small">
            <span>{t("form.replaced")}</span>
            <button
              type="button"
              className={buttonClass("secondary", "compact")}
              onClick={() => {
                setDraft((current) => ({
                  fields: { ...current.fields, artwork: previous.artwork, color: previous.color },
                  previous: null,
                }));
              }}
            >
              {t("form.restore")}
            </button>
          </div>
        ) : null}
        {fields.artwork ? (
          <p className={FIELD_HELP}>
            {t.rich("form.stored", {
              file: fields.artwork.origin.source.fileName,
              hash: fields.artwork.origin.source.sha256.slice(0, 16),
              code: (chunks) => <code>{chunks}</code>,
            })}
          </p>
        ) : null}
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor="field-color">
            {t("fields.color")}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              className={COLOR_INPUT}
              value={isHexColor(fields.color) ? fields.color.toLowerCase() : "#000000"}
              onChange={(event) => update({ color: event.target.value })}
              aria-label={t("fields.colorPicker")}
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
            {t("fields.colorHelp")}
          </span>
          {errors.color ? (
            <span id="field-color-error" className={STATUS_ERROR}>
              <ProblemText of={errors.color} />
            </span>
          ) : null}
        </div>
        <SvgGuide />
      </section>

      <section
        className={step === 1 ? cx(CARD, "grid min-w-0 gap-5 p-4 sm:p-6") : "hidden"}
        aria-labelledby={`${ids}-meta`}
      >
        <h2 id={`${ids}-meta`} className="text-subheading">
          {kind === "icon" ? t("fields.titleIcon") : t("fields.titleBorder")}
        </h2>
        <TextField
          name="nameEn"
          label={t("fields.nameEn")}
          required
          value={fields.nameEn}
          onChange={(nameEn) => update({ nameEn })}
          error={errors.nameEn}
        />
        {isNew ? (
          <TextField
            name="id"
            label={t("fields.id")}
            required
            value={assetId}
            onChange={(value) => {
              setIdEdited(true);
              setErrors((current) => {
                const rest = { ...current };
                delete rest.id;
                return rest;
              });
              setIdText(value.trim().toLowerCase());
            }}
            error={errors.id}
            help={t("fields.idHelp")}
          />
        ) : null}
        <TextField
          name="nameKm"
          label={t("fields.nameKm")}
          lang="km"
          value={fields.nameKm}
          onChange={(nameKm) => update({ nameKm })}
          error={errors.nameKm}
          help={t("fields.nameKmHelp")}
        />
        {kind === "icon" ? (
          <fieldset
            className="m-0 grid min-w-0 gap-2 border-0 p-0"
            aria-describedby={errors.purpose ? "field-purpose-error" : undefined}
          >
            <legend id="field-purpose" tabIndex={-1} className={cx(FIELD_LABEL, "mb-2 p-0")}>
              {t("fields.purpose")}{" "}
              <span className="font-normal text-fg-muted">{t("form.required")}</span>
            </legend>
            {(["functional", "decorative"] as const).map((value) => (
              <label
                key={value}
                className="flex cursor-pointer items-start gap-3 rounded-control border border-border-subtle p-3 text-small has-checked:border-fg"
              >
                <input
                  type="radio"
                  name="purpose"
                  className="mt-0.5 size-4.5 accent-action"
                  value={value}
                  checked={fields.purpose === value}
                  onChange={() => update({ purpose: value })}
                />
                <span className="grid gap-0.5">
                  <strong>{t(`fields.${value}`)}</strong>
                  <span className="text-fg-muted">{t(`fields.${value}Help`)}</span>
                </span>
              </label>
            ))}
            {errors.purpose ? (
              <span id="field-purpose-error" className={STATUS_ERROR}>
                <span aria-hidden="true">! </span>
                <ProblemText of={errors.purpose} />
              </span>
            ) : null}
          </fieldset>
        ) : null}
        <TextField
          name="summary"
          label={t("fields.summary")}
          multiline
          value={fields.summary}
          onChange={(summary) => update({ summary })}
          error={errors.summary}
        />
        <ClaimsEditor
          claims={fields.culturalClaims}
          onChange={(culturalClaims) => update({ culturalClaims })}
          errors={errors}
        />
        <TextField
          name="creator"
          label={t("fields.creator")}
          required
          value={fields.creator}
          onChange={(creator) => update({ creator })}
          error={errors.creator}
          help={t("fields.creatorHelp")}
        />
        <TextField
          name="source"
          label={t("fields.source")}
          required
          multiline
          value={fields.source}
          onChange={(source) => update({ source })}
          error={errors.source}
          help={t("fields.sourceHelp")}
        />
        <TextField
          name="reuseTerms"
          label={t("fields.reuseTerms")}
          required
          multiline
          value={fields.reuseTerms}
          onChange={(reuseTerms) => update({ reuseTerms })}
          error={errors.reuseTerms}
          help={t("fields.reuseTermsHelp")}
        />
        <TextField
          name="permissionEvidence"
          label={t("fields.permissionEvidence")}
          required
          value={fields.permissionEvidence}
          onChange={(permissionEvidence) => update({ permissionEvidence })}
          error={errors.permissionEvidence}
          help={t("fields.permissionEvidenceHelp")}
        />
      </section>

      {step === 2 && (
        <section className={cx(CARD, "grid min-w-0 gap-4 p-4 sm:p-6")}>
          <h2 className="text-subheading">{t("form.reviewTitle", { number })}</h2>
          <ArtworkSpecimen
            artwork={fields.artwork}
            color={fields.color}
            label={fields.nameEn || t("form.newArtwork")}
          />
          <FieldList kind={kind} fields={fields} draft />
          <p className="text-small text-fg-muted">{t("form.reviewText")}</p>
        </section>
      )}

      {/* Actions stay in reach on small screens. */}
      <div className="sticky bottom-0 z-5 -mx-4 grid gap-2 border-t border-border-subtle bg-bg/95 px-4 py-3 backdrop-blur-sm lg:mx-0 lg:rounded-panel lg:border lg:px-5">
        <div className="flex flex-wrap items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              disabled={disabled}
              className={buttonClass("ghost")}
              onClick={() => moveTo(step - 1)}
            >
              {t("form.back")}
            </button>
          )}
          <button
            type="submit"
            className={buttonClass("primary", "standard", "max-sm:flex-1")}
            disabled={disabled}
          >
            {step < 2
              ? t("form.continue")
              : pending === "submit"
                ? t("form.submitting")
                : t("form.submit")}
          </button>
          <button
            type="button"
            className={buttonClass("secondary", "standard", "max-sm:flex-1")}
            onClick={() => void save()}
            disabled={disabled}
          >
            {pending === "save" ? t("form.saving") : t("form.save")}
          </button>
        </div>
        <p
          role="status"
          aria-live="polite"
          className={
            message?.kind === "failed" || message?.kind === "refused"
              ? STATUS_ERROR
              : message
                ? STATUS_SUCCESS
                : importing
                  ? "text-caption text-fg-muted"
                  : "hidden text-caption text-fg-muted sm:block"
          }
        >
          {message ? (
            <DraftMessage of={message} revision={number} />
          ) : importing ? (
            t("form.waiting")
          ) : (
            t("form.hint")
          )}
        </p>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// One asset as the designer sees it

/** Every claim, with the reviewer's decision once there is one. */
function ClaimList({
  claims,
  review,
}: {
  readonly claims: readonly CulturalClaim[];
  readonly review: CulturalReview | null;
}) {
  const verdicts = useTranslations("workflow.claimVerdict");
  return (
    <ol className="m-0 grid list-decimal gap-4 pl-5">
      {claims.map((claim, index) => {
        const decided = review?.claims.find((decision) => decision.claim === index + 1);
        return (
          <li key={index}>
            <ClaimText claim={claim}>
              {decided ? (
                <p className="text-caption">
                  <strong>{verdicts(decided.decision)}</strong>
                  {decided.note ? (
                    <>
                      : <OriginalText>{decided.note}</OriginalText>
                    </>
                  ) : null}
                </p>
              ) : null}
            </ClaimText>
          </li>
        );
      })}
    </ol>
  );
}

export function FieldList({
  kind,
  fields,
  review = null,
  draft = false,
}: {
  readonly kind: AssetKind;
  readonly fields: AssetFields;
  readonly review?: CulturalReview | null;
  /** Still being written: an empty field says when it is needed to submit. */
  readonly draft?: boolean;
}) {
  const t = useTranslations("designer");
  const names = useTranslations("workflow.field");
  const kinds = useTranslations("workflow.kind");
  const original = (text: string, missing: string) =>
    text ? <OriginalText>{text}</OriginalText> : missing;
  const needed = (missing: string) => (draft ? `${missing} ${t("form.required")}` : missing);
  const rows: [string, ReactNode][] = [
    [names("kind"), kinds(kind)],
    [names("nameEn"), original(fields.nameEn, needed(t("record.notProvided")))],
    [
      names("nameKm"),
      fields.nameKm ? <span lang="km">{fields.nameKm}</span> : t("record.notProvided"),
    ],
    ...(kind === "icon"
      ? ([
          [
            names("purpose"),
            fields.purpose === "" ? needed(t("record.notChosen")) : t(`fields.${fields.purpose}`),
          ],
        ] as [string, ReactNode][])
      : []),
    [names("summary"), original(fields.summary, t("record.none"))],
    [
      names("culturalClaims"),
      fields.culturalClaims.length > 0 ? (
        <ClaimList claims={fields.culturalClaims} review={review} />
      ) : (
        t("record.none")
      ),
    ],
    [names("creator"), original(fields.creator, needed(t("record.notProvided")))],
    [names("source"), original(fields.source, needed(t("record.notProvided")))],
    [names("reuseTerms"), original(fields.reuseTerms, needed(t("record.notProvided")))],
    [
      t("record.permissionEvidence"),
      original(fields.permissionEvidence, needed(t("record.notRecorded"))),
    ],
    [names("color"), <code key="c">{fields.color}</code>],
  ];
  return (
    <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-small sm:grid-cols-[minmax(8rem,auto)_1fr] sm:gap-y-3 [&_dd]:m-0 [&_dd]:mb-2 [&_dd]:whitespace-pre-wrap sm:[&_dd]:mb-0 [&_dt]:text-fg-muted">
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
  readonly asset: Pick<Application, "id" | "kind">;
  readonly revision: Revision;
}) {
  const t = useTranslations("designer.record");
  const { artwork } = revision.fields;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="grid min-w-0 gap-6">
        <ArtworkSpecimen
          artwork={artwork}
          color={revision.fields.color}
          label={revision.fields.nameEn}
        />
        {artwork ? <SourceEvidence source={artwork.origin.source} /> : null}
      </div>
      <section className={cx(CARD, "grid gap-4 p-4 sm:p-6")} aria-label={t("label")}>
        <FieldList kind={asset.kind} fields={revision.fields} review={revision.culturalReview} />
      </section>
    </div>
  );
}

export function NewAsset() {
  const t = useTranslations("designer");
  const studio = useTranslations("studio");
  const router = useRouter();
  const hydrated = useHydrated();
  const [created, setCreated] = useState<Application | null>(null);

  return (
    <div className="grid gap-6">
      <nav aria-label={studio("breadcrumb")} className="text-small">
        <Link href="/studio/designer">{t("list.title")}</Link>
      </nav>
      <header className="mx-auto w-full max-w-form">
        <h1 className="text-heading">
          {created ? created.id : studio("upload")}{" "}
          <span className="text-small font-medium text-fg-muted">· {t("page.first")}</span>
        </h1>
      </header>
      {hydrated ? (
        <DraftForm
          app={created ?? undefined}
          revision={created ? latestRevision(created) : undefined}
          onCreated={(app) => {
            setCreated(app);
            // Same form, now backed by the saved record; a reload opens it from the API.
            window.history.replaceState(null, "", `/studio/designer/${app.id}`);
          }}
          onSaved={setCreated}
          onSubmitted={(app) => router.replace(`/studio/designer/${app.id}?submitted=1`)}
          onStale={() =>
            router.replace(created ? `/studio/designer/${created.id}` : "/studio/designer")
          }
        />
      ) : (
        <div
          role="status"
          className="mx-auto grid min-h-[80svh] w-full max-w-form content-start gap-5"
        >
          <span className="sr-only">{t("form.preparing")}</span>
          <div className="h-control animate-pulse rounded-panel bg-fill" />
          <div className="h-20 animate-pulse rounded-panel bg-fill" />
          <div className="h-44 animate-pulse rounded-panel border border-dashed border-border bg-surface" />
          <div className="h-44 animate-pulse rounded-panel bg-fill" />
        </div>
      )}
    </div>
  );
}

/** The text under `designer.page.locked` for a revision that nobody can edit now. */
function lockedKey(revision: Revision) {
  const key = statusKey(revision);
  return key === "status.submitted" || key === "approved.ready" || key === "approved.waiting"
    ? key
    : "status.superseded";
}

export function DesignerAsset({
  id,
  flash,
}: {
  readonly id: string;
  readonly flash: "saved" | "submitted" | null;
}) {
  const t = useTranslations("designer.page");
  const list = useTranslations("designer.list");
  const studio = useTranslations("studio");
  const { member } = useStudio();
  const record = useApplication(id);
  const [submitted, setSubmitted] = useState<number | null>(null);
  const [actionError, setActionError] = useState<Failure | null>(null);
  const [starting, setStarting] = useState(false);
  const [staleFromWrite, setStaleFromWrite] = useState(false);
  // Changes only when the designer loads the current version, so the draft
  // form starts again from the server's copy.
  const [formEpoch, setFormEpoch] = useState(0);
  const busy = useRef(false);

  if (record.status === "loading") return <LoadingState of="submission" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} of="submission" />;
  }
  if (record.status === "not-found" || (member && record.app.createdBy !== member.id)) {
    return (
      <EmptyState title={studio("notFound")}>
        <p>{t("notFoundText")}</p>
        <Link href="/studio/designer" className={buttonClass("primary")}>
          {list("title")}
        </Link>
      </EmptyState>
    );
  }

  const { app } = record;
  const revision = latestRevision(app);
  const feedback = latestChangeRequest(app);
  // Feedback is relevant while the designer is answering it.
  const showFeedback =
    feedback !== undefined &&
    (revision.status === "changes-requested" ||
      (revision.status === "draft" && feedback.revision === revision.number - 1));
  const editing = revision.status === "draft";

  async function loadCurrent() {
    const fresh = await record.reload();
    if (fresh) {
      setStaleFromWrite(false);
      setActionError(null);
      setFormEpoch((value) => value + 1);
    }
  }

  async function startNext() {
    if (busy.current) return;
    busy.current = true;
    setStarting(true);
    setActionError(null);
    try {
      const result = await performWrite(() => applicationsApi.startRevision(targetOf(app)), {
        id: app.id,
        expectedVersion: app.version,
        applied: (found) => found.currentRevision === revision.number + 1,
      });
      if (result.kind === "done") record.adopt(result.app);
      else {
        if (result.kind === "stale") setStaleFromWrite(true);
        setActionError(result);
      }
    } finally {
      busy.current = false;
      setStarting(false);
    }
  }

  const justSubmitted =
    submitted ??
    (flash === "submitted" && revision.status === "submitted" ? revision.number : null);

  return (
    <div className="grid gap-6">
      <nav
        aria-label={studio("breadcrumb")}
        className="flex flex-wrap items-center justify-between gap-3 text-small"
      >
        <Link href="/studio/designer">{list("title")}</Link>
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      </nav>
      <RevisionSummary asset={app} revision={revision}>
        {app.publishedRevision !== null && app.publishedRevision !== revision.number ? (
          <p className="text-small text-fg-muted">
            {t.rich("stillPublic", {
              number: app.publishedRevision,
              link: (chunks) => <Link href={`/assets/${app.id}`}>{chunks}</Link>,
            })}
          </p>
        ) : null}
      </RevisionSummary>

      {record.stale || staleFromWrite ? (
        <ChangedElsewhere
          live={record.live}
          then="editing"
          unsavedWork={editing}
          onRefresh={() => void loadCurrent()}
        />
      ) : null}

      {justSubmitted !== null ? (
        <p
          role="status"
          className="rounded-panel border border-success-text bg-success-subtle px-4 py-3 text-small"
        >
          {t.rich("submitted", {
            number: justSubmitted,
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </p>
      ) : flash === "saved" && revision.status === "draft" ? (
        <p
          role="status"
          className="rounded-panel border border-success-text bg-success-subtle px-4 py-3 text-small"
        >
          {t("saved")}
        </p>
      ) : null}

      {showFeedback && feedback ? (
        <FeedbackCallout event={feedback} revision={getRevision(app, feedback.revision)} />
      ) : null}

      {editing ? (
        <DraftForm
          key={`${revision.number}-${formEpoch}`}
          app={app}
          revision={revision}
          onCreated={record.adopt}
          onSaved={record.adopt}
          onStale={() => setStaleFromWrite(true)}
          onSubmitted={(next) => {
            record.adopt(next);
            setSubmitted(latestRevision(next).number);
            window.scrollTo({ top: 0 });
          }}
        />
      ) : (
        <>
          {revision.status === "changes-requested" || revision.status === "published" ? (
            <div className={cx(CARD, "grid gap-2 p-4 sm:p-5")}>
              <button
                type="button"
                className={buttonClass("primary", "standard", "w-fit")}
                onClick={() => void startNext()}
                disabled={starting}
              >
                {starting
                  ? t("starting")
                  : revision.status === "changes-requested"
                    ? t("address", { number: revision.number + 1 })
                    : t("start", { number: revision.number + 1 })}
              </button>
              <p className={FIELD_HELP}>
                {t(revision.status === "published" ? "copyPublished" : "copyChanges", {
                  number: revision.number,
                })}
              </p>
              {actionError ? (
                <p role="alert" className={STATUS_ERROR}>
                  <FailureText of={actionError} />
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-small text-fg-muted">
              <span aria-hidden="true">🔒 </span>
              {t(`locked.${lockedKey(revision)}`, { number: revision.number })}
            </p>
          )}
          <RevisionDetails asset={app} revision={revision} />
        </>
      )}

      <RevisionHistory events={app.history} />
    </div>
  );
}
