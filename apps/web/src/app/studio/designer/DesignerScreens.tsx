"use client";

import Link from "next/link";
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
  EmptyState,
  FeedbackCallout,
  LoadingState,
  RefreshControl,
  RevisionHistory,
  RevisionSummary,
  ServiceError,
  SourceEvidence,
  StaleNotice,
  WorkRow,
  formatTime,
} from "../../../components/workflow/parts";
import { Pagination } from "../../../components/Pagination";
import { ClaimText } from "../../../components/ClaimText";
import { useStudio } from "../../../components/workflow/StudioGate";
import { applicationsApi } from "../../../lib/api/client";
import { isBlankClaim, type CulturalClaim } from "../../../lib/claims";
import { useHydrated } from "../../../lib/useHydrated";
import { withServerArtwork } from "../../../lib/workflow/importArtwork";
import {
  CLAIM_VERDICT_LABEL,
  EMPTY_FIELDS,
  getRevision,
  submissionIssues,
  KIND_LABEL,
  REVISION_STATUSES,
  STATUS_LABEL,
  latestChangeRequest,
  statusText,
  latestRevision,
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
import { describeFailure, performWrite, type WriteResult } from "../../../lib/workflow/write";
import { ArtworkImport } from "./ArtworkImport";
import { ClaimsEditor } from "./ClaimsEditor";
import { SvgGuide } from "./SvgGuide";
import { TextField } from "./TextField";

// ---------------------------------------------------------------------------
// Submissions list

const NEXT_ACTION: Record<RevisionStatus, { label: string; primary: boolean }> = {
  draft: { label: "Continue draft", primary: true },
  submitted: { label: "View submitted revision", primary: false },
  "changes-requested": { label: "Address feedback", primary: true },
  approved: { label: "View approved revision", primary: false },
  published: { label: "View or start a new revision", primary: false },
  superseded: { label: "View", primary: false },
};

const PAGE_SIZE = 20;

export function MySubmissions() {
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
          <h1 className="text-heading">Submissions</h1>
          <p className="text-fg-muted">
            Icons and borders you can manage, with the most recent changes first.
          </p>
        </div>
        <Link href="/studio/designer/new" className={buttonClass("primary")}>
          Upload artwork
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
            Search
          </label>
          <input
            id={`${ids}-q`}
            className={INPUT}
            type="search"
            value={query}
            maxLength={100}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ID, English or Khmer name"
          />
        </div>
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${ids}-kind`}>
            Type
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
            <option value="">All types</option>
            <option value="icon">Icons</option>
            <option value="horizontal-border">Horizontal borders</option>
          </select>
        </div>
        <div className={FIELD}>
          <label className={FIELD_LABEL} htmlFor={`${ids}-status`}>
            Status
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
            <option value="">Any status</option>
            {REVISION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonClass("secondary")}>
          Search
        </button>
      </form>

      {list.status === "loading" ? (
        <LoadingState label="Loading submissions…" />
      ) : list.status === "error" ? (
        <ServiceError error={list.error} onRetry={list.refresh} what="the submissions" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Pagination
              label="Submission pages"
              className="flex-1"
              page={list.data.page}
              size={list.data.size}
              totalPages={list.data.totalPages}
              totalItems={list.data.totalItems}
              noun={["submission", "submissions"]}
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
              <EmptyState title="No submissions match">
                <p>Try another name or clear the filters.</p>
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
                  Clear filters
                </button>
              </EmptyState>
            ) : (
              <EmptyState title="No submissions yet">
                <p>
                  Import an SVG icon or border. You can save the draft incomplete and come back
                  later.
                </p>
                <Link href="/studio/designer/new" className={buttonClass("primary")}>
                  Import your first artwork
                </Link>
              </EmptyState>
            )
          ) : (
            <ul className="m-0 grid list-none gap-3 p-0">
              {list.data.items.map((row) => {
                const action = NEXT_ACTION[row.status];
                return (
                  <WorkRow
                    key={row.id}
                    row={row}
                    href={`/studio/designer/${row.id}`}
                    action={action.label}
                    primary={action.primary}
                    note={
                      <>
                        <span>Updated {formatTime(row.updatedAt)}</span>
                        {row.publishedRevision !== null &&
                        row.publishedRevision !== row.revision ? (
                          <span>· Public: revision {row.publishedRevision}</span>
                        ) : null}
                      </>
                    }
                  />
                );
              })}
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

const FIELD_NAMES: Record<FormField, string> = {
  artwork: "Artwork",
  color: "Default color",
  nameEn: "Working name",
  id: "Asset ID",
  kind: "Asset type",
  nameKm: "Khmer name",
  purpose: "Purpose",
  summary: "Description",
  culturalClaims: "Cultural claims",
  creator: "Creator",
  source: "Source",
  reuseTerms: "Reuse terms",
  permissionEvidence: "Permission evidence",
  reason: "Reason",
};

const CLAIM_PARTS: Record<string, string> = {
  kind: "type",
  statement: "statement",
  source: "source",
  scope: "where it applies",
};

/** Every problem in the order of the form, with a name for its link. */
function listedErrors(errors: FieldErrors): { key: keyof FieldErrors; label: string }[] {
  return FIELD_ORDER.flatMap((field) => [
    ...(errors[field] ? [{ key: field, label: FIELD_NAMES[field] }] : []),
    ...(field === "culturalClaims" ? claimErrors(errors) : []),
  ]);
}

function claimErrors(errors: FieldErrors) {
  return (Object.keys(errors) as (keyof FieldErrors)[]).flatMap((key) => {
    const [field, number, part] = key.split(".");
    return field === "culturalClaims" && number && part && errors[key]
      ? [{ key, label: `Claim ${number}, ${CLAIM_PARTS[part] ?? part}` }]
      : [];
  });
}

type Message = { kind: "success" | "error"; text: string } | null;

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
  const [message, setMessage] = useState<Message>(null);
  const [pending, setPending] = useState<"save" | "submit" | null>(null);
  const [importing, setImporting] = useState(false);
  // Blocks a second click before React re-renders the disabled buttons.
  const busy = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const assetId = app?.id ?? (idEdited ? idText : suggestId(fields.nameEn, kind));

  // The API drops claims without any text, so they are not unsaved work.
  const culturalClaims = fields.culturalClaims.filter((claim) => !isBlankClaim(claim));
  const dirty =
    JSON.stringify({ ...fields, culturalClaims }) !==
      JSON.stringify(revision?.fields ?? EMPTY_FIELDS) ||
    (isNew && (idEdited || kind !== "icon"));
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
      if (!window.confirm("Leave without saving your draft?")) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", confirmLeave, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", confirmLeave, true);
    };
  }, [dirty, importing]);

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
  function fail(result: Exclude<WriteResult, { kind: "done" }>, action: string) {
    keepCopy();
    if (result.kind === "stale") {
      onStale(result.current);
      setMessage({ kind: "error", text: `${action} did not happen. ${describeFailure(result)}` });
      return;
    }
    if (result.kind === "rejected" && result.error.code === "VALIDATION") {
      const fieldErrors = result.error.fieldErrors as FieldErrors;
      setErrors(fieldErrors);
      const listed = listedErrors(fieldErrors).length > 0;
      setMessage({
        kind: "error",
        text: listed ? result.error.message : `${result.error.message}`,
      });
      if (listed) requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setMessage({ kind: "error", text: `${action} did not complete. ${describeFailure(result)}` });
  }

  async function createFirst(): Promise<Application | null> {
    const result = await performWrite(() => applicationsApi.create({ id: assetId, kind, fields }), {
      id: assetId,
      expectedVersion: null,
      applied: (found) => found.kind === kind && found.currentRevision === 1,
    });
    if (result.kind !== "done") {
      fail(result, "Saving");
      return null;
    }
    clearUnsaved(recoveryScope(undefined, number, memberId));
    onCreated(result.app);
    return result.app;
  }

  async function save() {
    if (busy.current || importing) return;
    if (isNew && !assetId) {
      setErrors({ id: "Add a name or asset ID to save a draft." });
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
          setMessage({
            kind: "success",
            text: `Draft saved at ${formatTime(created.updatedAt)}. Revision 1 is a private draft.`,
          });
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
        fail(result, "Saving");
        return;
      }
      clearUnsaved(scope);
      setErrors({});
      onSaved(result.app);
      setMessage({
        kind: "success",
        text: `${result.confirmedAfterError ? "The connection dropped, but the API had saved it. " : ""}Draft saved at ${formatTime(result.app.updatedAt)}. Revision ${number} is still a private draft.`,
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
        fail(result, "Submitting");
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
        aria-label="Submission steps"
        ref={stepsRef}
        tabIndex={-1}
        className="grid grid-cols-3 border-b border-border"
      >
        {["Artwork", "Details", "Review"].map((title, index) => (
          <button
            type="button"
            key={title}
            disabled={disabled}
            className="tab-line px-1"
            aria-current={step === index ? "step" : undefined}
            onClick={() => moveTo(index)}
          >
            {index + 1}. {title}
          </button>
        ))}
      </nav>
      {recovered ? (
        <div
          role="note"
          className="grid gap-2 rounded-panel border border-warning-border bg-warning-subtle px-4 py-3 text-small"
        >
          <strong className="text-warning-text">Unsaved edits found</strong>
          <span>
            This browser kept a local copy at {formatTime(recovered.savedAt)}; its input was kept
            here (not on the server). Restore it to continue, or discard it.
          </span>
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
                setMessage({ kind: "success", text: "Unsaved edits restored. Save to keep them." });
              }}
            >
              Restore unsaved edits
            </button>
            <button
              type="button"
              className={buttonClass("ghost", "compact")}
              onClick={() => {
                clearUnsaved(scope);
                setRecovered(null);
              }}
            >
              Discard them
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
            {errorList.length === 1 ? "1 thing" : `${errorList.length} things`} to fix. Your edits
            are kept.
          </strong>
          <ul className="m-0 grid gap-1 pl-5 text-small">
            {errorList.map(({ key, label }) => (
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
                  {label}
                </a>
                : {errors[key]}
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
          onArtwork={replaceArtwork}
          onBusy={setImporting}
          error={errors.artwork ?? errors.kind}
        />
        <ArtworkSpecimen
          artwork={fields.artwork}
          color={fields.color}
          label={fields.nameEn || `Untitled ${KIND_LABEL[kind].toLowerCase()}`}
        />
        {previous ? (
          <div className="flex flex-wrap items-center gap-3 text-small">
            <span>Artwork replaced (not saved yet).</span>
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
              Restore the previous artwork
            </button>
          </div>
        ) : null}
        {fields.artwork ? (
          <p className={FIELD_HELP}>
            Source file stored by the API as evidence: {fields.artwork.origin.source.fileName},
            SHA-256 <code>{fields.artwork.origin.source.sha256.slice(0, 16)}…</code>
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
      </section>

      <section
        className={step === 1 ? cx(CARD, "grid min-w-0 gap-5 p-4 sm:p-6") : "hidden"}
        aria-labelledby={`${ids}-meta`}
      >
        <h2 id={`${ids}-meta`} className="text-subheading">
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
              setErrors((current) => {
                const rest = { ...current };
                delete rest.id;
                return rest;
              });
              setIdText(value.trim().toLowerCase());
            }}
            error={errors.id}
            help="Lowercase letters, digits and hyphens. Becomes the public URL once published; fixed after the first save. IDs starting with “dev-” are reserved."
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
        <ClaimsEditor
          claims={fields.culturalClaims}
          onChange={(culturalClaims) => update({ culturalClaims })}
          errors={errors}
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
        <TextField
          name="permissionEvidence"
          label="Permission evidence"
          required
          value={fields.permissionEvidence}
          onChange={(permissionEvidence) => update({ permissionEvidence })}
          error={errors.permissionEvidence}
          help="Where the creator’s permission can be checked: a signed form, a message and its date, or “My own drawing”. Never shown publicly."
        />
      </section>

      {step === 2 && (
        <section className={cx(CARD, "grid min-w-0 gap-4 p-4 sm:p-6")}>
          <h2 className="text-subheading">Review revision {number}</h2>
          <ArtworkSpecimen
            artwork={fields.artwork}
            color={fields.color}
            label={fields.nameEn || "New artwork"}
          />
          <FieldList kind={kind} fields={fields} />
          <p className="text-small text-fg-muted">
            Submitting locks this revision for technical and visual review. Publication is a
            separate step.
          </p>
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
              Back
            </button>
          )}
          <button
            type="submit"
            className={buttonClass("primary", "standard", "max-sm:flex-1")}
            disabled={disabled}
          >
            {step < 2 ? "Continue →" : pending === "submit" ? "Submitting…" : "Submit for review"}
          </button>
          <button
            type="button"
            className={buttonClass("secondary", "standard", "max-sm:flex-1")}
            onClick={() => void save()}
            disabled={disabled}
          >
            {pending === "save" ? "Saving…" : "Save draft"}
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
                : importing
                  ? "text-caption text-fg-muted"
                  : "hidden text-caption text-fg-muted sm:block"
          }
        >
          {message
            ? message.text
            : importing
              ? "Waiting for the API to finish with the file…"
              : "Save an incomplete draft any time. A name or asset ID is required."}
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
  return (
    <ol className="m-0 grid list-decimal gap-4 pl-5">
      {claims.map((claim, index) => {
        const decided = review?.claims.find((decision) => decision.claim === index + 1);
        return (
          <li key={index}>
            <ClaimText claim={claim}>
              {decided ? (
                <p className="text-caption">
                  <strong>{CLAIM_VERDICT_LABEL[decided.decision]}</strong>
                  {decided.note ? `: ${decided.note}` : ""}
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
}: {
  readonly kind: AssetKind;
  readonly fields: AssetFields;
  readonly review?: CulturalReview | null;
}) {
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
      "Cultural claims",
      fields.culturalClaims.length > 0 ? (
        <ClaimList claims={fields.culturalClaims} review={review} />
      ) : (
        "None"
      ),
    ],
    ["Creator", fields.creator],
    ["Source", fields.source],
    ["Reuse terms", fields.reuseTerms],
    ["Permission evidence (private)", fields.permissionEvidence || "Not recorded"],
    ["Default color", <code key="c">{fields.color}</code>],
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
      <section className={cx(CARD, "grid gap-4 p-4 sm:p-6")} aria-label="Metadata and provenance">
        <FieldList kind={asset.kind} fields={revision.fields} review={revision.culturalReview} />
      </section>
    </div>
  );
}

export function NewAsset() {
  const router = useRouter();
  const hydrated = useHydrated();
  const [created, setCreated] = useState<Application | null>(null);

  return (
    <div className="grid gap-6">
      <nav aria-label="Breadcrumb" className="text-small">
        <Link href="/studio/designer">Submissions</Link>
      </nav>
      <header className="mx-auto w-full max-w-form">
        <h1 className="text-heading">
          {created ? created.id : "Upload artwork"}{" "}
          <span className="text-small font-medium text-fg-muted">· Rev. 1</span>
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
          <span className="sr-only">Preparing the artwork form…</span>
          <div className="h-control animate-pulse rounded-panel bg-fill" />
          <div className="h-20 animate-pulse rounded-panel bg-fill" />
          <div className="h-44 animate-pulse rounded-panel border border-dashed border-border bg-surface" />
          <div className="h-44 animate-pulse rounded-panel bg-fill" />
        </div>
      )}
      <SvgGuide />
    </div>
  );
}

export function DesignerAsset({
  id,
  flash,
}: {
  readonly id: string;
  readonly flash: "saved" | "submitted" | null;
}) {
  const { member } = useStudio();
  const record = useApplication(id);
  const [submitted, setSubmitted] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [staleFromWrite, setStaleFromWrite] = useState(false);
  // Changes only when the designer loads the current version, so the draft
  // form starts again from the server's copy.
  const [formEpoch, setFormEpoch] = useState(0);
  const busy = useRef(false);

  if (record.status === "loading") return <LoadingState label="Loading the submission…" />;
  if (record.status === "error") {
    return <ServiceError error={record.error} onRetry={record.refresh} what="this submission" />;
  }
  if (record.status === "not-found" || (member && record.app.createdBy !== member.id)) {
    return (
      <EmptyState title="Submission not found">
        <p>The submission is unavailable in your workspace.</p>
        <Link href="/studio/designer" className={buttonClass("primary")}>
          Submissions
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
        setActionError(describeFailure(result));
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
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center justify-between gap-3 text-small"
      >
        <Link href="/studio/designer">Submissions</Link>
        <RefreshControl
          refreshing={record.refreshing}
          refreshError={record.refreshError}
          onRefresh={record.refresh}
        />
      </nav>
      <RevisionSummary asset={app} revision={revision}>
        {app.publishedRevision !== null && app.publishedRevision !== revision.number ? (
          <p className="text-small text-fg-muted">
            Visitors still see revision {app.publishedRevision} until this one is approved and
            published. <Link href={`/assets/${app.id}`}>View public page</Link>
          </p>
        ) : null}
      </RevisionSummary>

      {record.stale || staleFromWrite ? (
        <StaleNotice
          message={`Someone acted on this submission elsewhere (now version ${record.live.version}, revision ${record.live.currentRevision}: ${statusText(latestRevision(record.live)).toLowerCase()}). This page still shows what you opened.`}
          unsavedWork={editing}
          onRefresh={() => void loadCurrent()}
        />
      ) : null}

      {justSubmitted !== null ? (
        <p
          role="status"
          className="rounded-panel border border-success-text bg-success-subtle px-4 py-3 text-small"
        >
          <strong>✓ Revision {justSubmitted} submitted.</strong> Status: awaiting review. Next: a
          reviewer requests changes or approves it. This revision is now read-only.
        </p>
      ) : flash === "saved" && revision.status === "draft" ? (
        <p
          role="status"
          className="rounded-panel border border-success-text bg-success-subtle px-4 py-3 text-small"
        >
          ✓ Draft saved. It stays private until you submit it.
        </p>
      ) : null}

      {showFeedback && feedback ? (
        <FeedbackCallout event={feedback} revision={getRevision(app, feedback.revision)} />
      ) : null}

      {editing ? (
        <>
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
          <SvgGuide />
        </>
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
                  ? "Starting…"
                  : revision.status === "changes-requested"
                    ? `Address feedback in revision ${revision.number + 1}`
                    : `Start revision ${revision.number + 1}`}
              </button>
              <p className={FIELD_HELP}>
                Copies revision {revision.number} into a new draft. Revision {revision.number}
                {revision.status === "published"
                  ? " stays public until the new one is published."
                  : " and the reviewer's comment are kept."}
              </p>
              {actionError ? (
                <p role="alert" className={STATUS_ERROR}>
                  {actionError}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-small text-fg-muted">
              <span aria-hidden="true">🔒 </span>Revision {revision.number} is read-only while it is{" "}
              {revision.status === "submitted"
                ? "awaiting review"
                : revision.status === "approved"
                  ? revision.culturallyApprovedAt
                    ? "waiting for publication"
                    : "awaiting cultural review"
                  : "superseded"}
              .
            </p>
          )}
          <RevisionDetails asset={app} revision={revision} />
        </>
      )}

      <RevisionHistory events={app.history} />
    </div>
  );
}
