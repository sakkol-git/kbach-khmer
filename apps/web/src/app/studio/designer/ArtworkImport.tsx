"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState, type DragEvent } from "react";
import {
  IMPORT_LIMITS,
  importSvg,
  startingMovement,
  withMovement,
  type ImportIssue,
  type ImportResult,
  type MovementSettings,
} from "kbach-khmer-svg-import";
import { FIELD_HELP, FIELD_LABEL, STATUS_ERROR, buttonClass, cx } from "../../../components/ui";
import { ErrorText } from "../../../components/ErrorText";
import { ImportFinding } from "../../../components/workflow/ImportFinding";
import { ProblemText } from "../../../components/workflow/text";
import {
  isApiError,
  sourcesApi,
  type ApiError,
  type ImportIssueLike,
  type ServerConversion,
  type StoredSource,
} from "../../../lib/api/client";
import { sha256Hex } from "../../../lib/workflow/hash";
import {
  conversionDisagreement,
  fileTooLarge,
  type Disagreement,
} from "../../../lib/workflow/importArtwork";
import {
  ASSET_KINDS,
  type Artwork,
  type AssetFields,
  type AssetKind,
  type FieldProblem,
} from "../../../lib/workflow/model";
import { isLoaderArtwork } from "../../../lib/workflow/movement";
import { MovementEditor } from "./MovementEditor";

interface ChosenFile {
  readonly fileName: string;
  readonly bytes: Uint8Array;
  /** Computed in the browser; compared with the server's. */
  readonly sha256: string;
}

/** Why the API step could not finish: the API's error, a text `designer.import.failure.*`, or both. */
interface Failure {
  readonly error?: ApiError;
  readonly key?: "checksum" | "upload" | "unreachable" | "converter";
}

/**
 * One attempt to use a file: the browser's check, then the API's.
 * - `local`: the browser's importer result (instant feedback).
 * - `server`: what the API stored and how it converted the file.
 * - `failure`: why the API step could not finish (network, refusal).
 */
interface Attempt {
  /** The file as the designer chose it. */
  readonly chosen: ChosenFile;
  /** The file that is used: a loader's may have movement written in it here. */
  readonly file: ChosenFile;
  readonly kind: AssetKind;
  readonly local: ImportResult;
  readonly phase: "checking" | "uploading" | "converting" | "done" | "failed";
  readonly stored: StoredSource | null;
  readonly server: ServerConversion | null;
  readonly disagreement: Disagreement | null;
  readonly failure: Failure | null;
  /** True when the server's artwork was put into the draft. */
  readonly applied: boolean;
}

function IssueItem({ issue }: { readonly issue: ImportIssue | ImportIssueLike }) {
  const t = useTranslations("designer.import");
  return (
    <li className="grid gap-0.5">
      <span>
        {issue.element ? (
          <code className="text-caption">
            {issue.element}
            {issue.attribute ? ` ${issue.attribute}` : ""}
          </code>
        ) : null}
        {issue.line ? (
          <span className="text-caption text-fg-muted"> · {t("line", { line: issue.line })}</span>
        ) : null}
        {issue.element || issue.line ? " " : null}
        <ImportFinding of={issue} part="message" />
      </span>
      {issue.fix ? (
        <span className="text-fg-muted">
          <strong className="font-semibold text-fg">{t("fix")} </strong>
          <ImportFinding of={issue} part="fix" />
        </span>
      ) : null}
    </li>
  );
}

/** The same file with other text in it. */
async function rewritten(file: ChosenFile, text: string): Promise<ChosenFile> {
  const bytes = new TextEncoder().encode(text);
  return { fileName: file.fileName, bytes, sha256: await sha256Hex(bytes) };
}

/**
 * A loader's file with a first movement, when it has parts and none of them
 * moves yet. Any other file is returned as it is.
 */
async function withFirstMovement(file: ChosenFile): Promise<ChosenFile> {
  if (file.bytes.byteLength > IMPORT_LIMITS.maxBytes) return file;
  const text = new TextDecoder().decode(file.bytes);
  const settings = startingMovement(text);
  return settings ? rewritten(file, withMovement(text, settings)) : file;
}

/** What to say when uploading or converting fails. */
function failureOf(caught: unknown): Failure {
  if (!isApiError(caught)) return { key: "upload" };
  if (caught.code === "UNAVAILABLE") return { error: caught, key: "unreachable" };
  return caught.code === "CONVERTER_UNAVAILABLE" || caught.code === "CONVERTER_FAILED"
    ? { error: caught, key: "converter" }
    : { error: caught };
}

/**
 * Choose the asset type and an SVG file. The file is checked in the browser
 * first, then uploaded and converted by the API; only the API's artwork is put
 * into the draft. Previews are drawn from converted geometry, never from the
 * uploaded markup. A file that fails at any step leaves the draft (metadata
 * and earlier artwork) untouched.
 */
export function ArtworkImport({
  kind,
  kindFixed,
  onKindChange,
  fields,
  onArtwork,
  onBusy,
  error,
}: {
  readonly kind: AssetKind;
  /** The asset type cannot change after the first save. */
  readonly kindFixed: boolean;
  readonly onKindChange: (kind: AssetKind) => void;
  readonly fields: AssetFields;
  /** Called with the API's artwork after a successful conversion. */
  readonly onArtwork: (artwork: Artwork, color: string) => void;
  /** Tells the form an import is running, so it does not save half-way. */
  readonly onBusy: (busy: boolean) => void;
  readonly error: FieldProblem | undefined;
}) {
  const t = useTranslations("designer.import");
  const form = useTranslations("designer.form");
  const kinds = useTranslations("workflow.kind");
  const ids = useId();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [dragging, setDragging] = useState(false);
  const [movementError, setMovementError] = useState<ApiError | "failed" | null>(null);
  // The latest attempt; an older one finishing late must not overwrite it.
  const current = useRef(0);

  const busy = attempt !== null && attempt.phase !== "done" && attempt.phase !== "failed";

  async function serverStep(file: ChosenFile, as: AssetKind, local: ImportResult, run: number) {
    const update = (patch: Partial<Attempt>) => {
      if (current.current !== run) return;
      setAttempt((previous) => (previous ? { ...previous, ...patch } : previous));
    };
    onBusy(true);
    try {
      update({ phase: "uploading", failure: null });
      const stored = await sourcesApi.upload(file.bytes, file.fileName);
      if (stored.sha256 !== file.sha256 || stored.byteLength !== file.bytes.byteLength) {
        update({ phase: "failed", stored, failure: { key: "checksum" } });
        return;
      }
      update({ phase: "converting", stored });
      const server = await sourcesApi.convert(stored.sha256, as);
      const disagreement = conversionDisagreement(local, server);
      if (current.current !== run) return;
      if (server.ok) {
        onArtwork(server.artwork, server.color);
      }
      update({ phase: "done", server, disagreement, applied: server.ok });
    } catch (caught) {
      update({ phase: "failed", failure: failureOf(caught) });
    } finally {
      if (current.current === run) onBusy(false);
    }
  }

  async function start(chosen: ChosenFile, as: AssetKind) {
    const run = current.current + 1;
    current.current = run;
    const file = as === "loader" ? await withFirstMovement(chosen) : chosen;
    if (current.current !== run) return;
    const local =
      file.bytes.byteLength > IMPORT_LIMITS.maxBytes
        ? fileTooLarge(file.bytes.byteLength)
        : importSvg(file.bytes, { kind: as });
    setAttempt({
      chosen,
      file,
      kind: as,
      local,
      phase: local.ok ? "uploading" : "failed",
      stored: null,
      server: null,
      disagreement: null,
      failure: null,
      applied: false,
    });
    // Only a file the browser accepts is uploaded; the API would refuse the others too.
    if (local.ok) void serverStep(file, as, local, run);
  }

  /** Writes the movement into the stored file and imports the result like a new file. */
  async function applyMovement(settings: MovementSettings) {
    const source = fields.artwork?.origin.source;
    if (!source || busy) return;
    setMovementError(null);
    try {
      const bytes =
        attempt?.file.sha256 === source.sha256
          ? attempt.file.bytes
          : await sourcesApi.download(source.sha256);
      const text = withMovement(new TextDecoder().decode(bytes), settings);
      const file = { fileName: source.fileName, bytes, sha256: source.sha256 };
      await start(await rewritten(file, text), "loader");
    } catch (caught) {
      setMovementError(isApiError(caught) ? caught : "failed");
    }
  }

  async function choose(file: File | undefined) {
    if (!file || busy) return;
    if (file.size > IMPORT_LIMITS.maxBytes) {
      // Checked before reading or parsing anything.
      current.current += 1;
      const empty = { fileName: file.name, bytes: new Uint8Array(), sha256: "" };
      setAttempt({
        chosen: empty,
        file: empty,
        kind,
        local: fileTooLarge(file.size),
        phase: "failed",
        stored: null,
        server: null,
        disagreement: null,
        failure: null,
        applied: false,
      });
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const sha256 = await sha256Hex(bytes);
    await start({ fileName: file.name, bytes, sha256 }, kind);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void choose(event.dataTransfer.files[0]);
  }

  const local = attempt?.local;
  const server = attempt?.server ?? null;
  const viewBox = local?.details.viewBox;
  const counts = server?.ok
    ? countShapes(server.artwork.drawing.shapes)
    : local?.ok
      ? local.artwork.counts
      : null;
  const colors = server?.ok ? [server.color] : (local?.details.colors ?? []);
  const issues: readonly (ImportIssue | ImportIssueLike)[] =
    server && !server.ok ? server.issues : local && !local.ok ? local.issues : [];
  const notes = server ? server.notes : (local?.notes ?? []);
  const succeeded = attempt?.applied === true;
  const failed =
    attempt !== null && (attempt.phase === "failed" || (attempt.phase === "done" && !succeeded));

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <fieldset
        className="m-0 grid min-w-0 gap-2 border-0 p-0"
        aria-describedby={`${ids}-kind-help`}
      >
        <legend className={cx(FIELD_LABEL, "mb-1 p-0")}>{t("kind")}</legend>
        <p id={`${ids}-kind-help`} className="sr-only">
          {t("kindHelp")}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {ASSET_KINDS.map((value) => (
            <label
              key={value}
              className={cx(
                "flex items-start gap-2 rounded-control border border-border-subtle p-2 text-small has-checked:border-fg sm:p-3",
                kindFixed && value !== kind ? "opacity-60" : "cursor-pointer",
              )}
            >
              <input
                type="radio"
                name={`${ids}-kind`}
                className="mt-0.5 size-4.5 shrink-0 accent-action"
                value={value}
                checked={kind === value}
                disabled={(kindFixed && value !== kind) || busy}
                onChange={() => {
                  onKindChange(value);
                  // Convert the same file again for the new type.
                  if (attempt && attempt.chosen.bytes.byteLength > 0) {
                    void start(attempt.chosen, value);
                  }
                }}
              />
              <span className="grid gap-0.5">
                <strong>{kinds(value)}</strong>
                <span className="hidden text-fg-muted sm:block">{t(value)}</span>
              </span>
            </label>
          ))}
        </div>
        {kindFixed ? <span className={FIELD_HELP}>{t("fixed")}</span> : null}
      </fieldset>

      <div
        className={cx(
          "grid min-w-0 grid-cols-[minmax(0,1fr)] justify-items-start gap-2 rounded-panel border border-dashed p-4",
          dragging ? "border-action bg-fill" : "border-border-control",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <label htmlFor="field-artwork" className={FIELD_LABEL}>
          {t("file")}{" "}
          <span className="font-normal text-fg-muted">
            {fields.artwork ? t("another") : form("required")}
          </span>
        </label>
        <input
          id="field-artwork"
          type="file"
          accept=".svg,image/svg+xml"
          disabled={busy}
          // The field is emptied after each file, so its "No file chosen" is only true at the start.
          className={cx(
            "w-full max-w-full min-w-0 text-small file:mr-3 file:min-h-control file:cursor-pointer file:rounded-control file:border file:border-border-control file:bg-surface-raised file:px-3 file:font-medium file:text-fg",
            (attempt || fields.artwork) && "text-transparent",
          )}
          aria-describedby={`${ids}-file-help${error ? " field-artwork-error" : ""}`}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <span id={`${ids}-file-help`} className={FIELD_HELP}>
          {t.rich("help", {
            limit: IMPORT_LIMITS.maxBytes / 1024,
            link: (chunks) => <a href="#svg-guide">{chunks}</a>,
          })}
        </span>
        {attempt && attempt.phase !== "done" && attempt.phase !== "failed" ? (
          <span role="status" className="text-small text-fg-muted">
            {t(`phase.${attempt.phase}`)}
          </span>
        ) : null}
      </div>
      {error ? (
        <span id="field-artwork-error" className={STATUS_ERROR}>
          <span aria-hidden="true">! </span>
          <ProblemText of={error} />
        </span>
      ) : null}

      {attempt && local && !busy ? (
        <section
          aria-live="polite"
          aria-labelledby={`${ids}-result`}
          className={cx(
            "grid gap-3 rounded-panel border-2 px-4 py-3 text-small",
            succeeded ? "border-success-text bg-success-subtle" : "border-danger bg-surface-raised",
          )}
        >
          <h3 id={`${ids}-result`} className={cx("text-body", succeeded ? "" : "text-danger-text")}>
            {succeeded
              ? t("converted", { file: attempt.file.fileName })
              : issues.length > 0
                ? t("refused", { file: attempt.file.fileName, count: issues.length })
                : t("unused", { file: attempt.file.fileName })}
          </h3>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 [&_dd]:m-0 [&_dt]:text-fg-muted">
            <dt>viewBox</dt>
            <dd className="font-mono text-caption">
              {viewBox
                ? `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`
                : t("notFound")}
            </dd>
            <dt>{t("foreground")}</dt>
            <dd className="flex flex-wrap items-center gap-2">
              {colors.length === 0
                ? t("noColor")
                : colors.map((color) => (
                    <span
                      key={color}
                      className="inline-flex items-center gap-2 font-mono text-caption"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block size-4 rounded-control border border-border"
                        style={{ background: color }}
                      />
                      {color}
                    </span>
                  ))}
            </dd>
            {counts ? (
              <>
                <dt>{t("shapes")}</dt>
                <dd>
                  {(["rect", "circle", "polygon", "outline"] as const)
                    .filter((type) => counts[type] > 0)
                    .map((type) => t(`shape.${type}`, { count: counts[type] }))
                    .join(", ")}
                </dd>
              </>
            ) : null}
            <dt>API</dt>
            <dd>
              {succeeded && attempt.stored
                ? t("api.converted", { hash: attempt.stored.sha256.slice(0, 12) })
                : server && !server.ok
                  ? t("api.refused")
                  : local.ok
                    ? t("api.unconfirmed")
                    : t("api.local")}
            </dd>
          </dl>
          {attempt.disagreement ? (
            <p className="m-0 rounded-control bg-warning-subtle px-3 py-2">
              <strong className="text-warning-text">{t("disagree.title")} </strong>
              {attempt.disagreement.key === "color"
                ? t("disagree.color", {
                    server: attempt.disagreement.server,
                    local: attempt.disagreement.local,
                  })
                : t(`disagree.${attempt.disagreement.key}`)}
            </p>
          ) : null}
          {succeeded ? (
            <p className="m-0">
              {t("success")}
              {attempt.file !== attempt.chosen ? ` ${t("firstMovement")}` : null}
            </p>
          ) : (
            <>
              {issues.length > 0 ? (
                <ul className="m-0 grid gap-2 pl-5">
                  {issues.map((issue, index) => (
                    <IssueItem key={index} issue={issue} />
                  ))}
                </ul>
              ) : null}
              {attempt.failure ? (
                <p role="alert" className={STATUS_ERROR}>
                  {attempt.failure.error ? (
                    <>
                      <ErrorText error={attempt.failure.error} />{" "}
                    </>
                  ) : null}
                  {attempt.failure.key ? t(`failure.${attempt.failure.key}`) : null}
                </p>
              ) : null}
              <p className="m-0 font-semibold">
                {fields.artwork ? t("keptPrevious") : t("keptNothing")}
              </p>
            </>
          )}
          {notes.length > 0 ? (
            <ul className="m-0 grid gap-1 pl-5 text-fg-muted">
              {notes.map((note, index) => (
                <li key={index}>
                  {note.element ? <code className="text-caption">{note.element}</code> : null}{" "}
                  <ImportFinding of={note} part="message" />
                </li>
              ))}
            </ul>
          ) : null}
          {failed ? (
            <div className="flex flex-wrap gap-2">
              {attempt.failure && local.ok ? (
                <button
                  type="button"
                  className={buttonClass("primary", "compact", "w-fit")}
                  onClick={() => void start(attempt.chosen, attempt.kind)}
                >
                  {t("retry")}
                </button>
              ) : null}
              <button
                type="button"
                className={buttonClass("secondary", "compact", "w-fit")}
                onClick={() => {
                  current.current += 1;
                  setAttempt(null);
                }}
              >
                {t("dismiss")}
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
      {fields.artwork && kind === "loader" && isLoaderArtwork(fields.artwork) ? (
        <MovementEditor
          key={fields.artwork.origin.source.sha256}
          artwork={fields.artwork}
          color={fields.color}
          disabled={busy}
          onApply={(settings) => void applyMovement(settings)}
        />
      ) : null}
      {movementError ? (
        <p role="alert" className={STATUS_ERROR}>
          {movementError === "failed" ? t("failure.movement") : <ErrorText error={movementError} />}
        </p>
      ) : null}
    </div>
  );
}

function countShapes(shapes: readonly { readonly type: string }[]) {
  return {
    rect: shapes.filter((s) => s.type === "rect").length,
    circle: shapes.filter((s) => s.type === "circle").length,
    polygon: shapes.filter((s) => s.type === "polygon").length,
    outline: shapes.filter((s) => s.type === "outline").length,
  };
}
