"use client";

import { useId, useState, type DragEvent } from "react";
import {
  IMPORT_LIMITS,
  importSvg,
  type ImportIssue,
  type ImportResult,
} from "kbach-khmer-svg-import";
import { FIELD_HELP, FIELD_LABEL, STATUS_ERROR, buttonClass, cx } from "../../../components/ui";
import { sha256Hex } from "../../../lib/workflow/hash";
import { applyImport, type ImportedFile } from "../../../lib/workflow/importArtwork";
import { KIND_LABEL, type AssetFields, type AssetKind } from "../../../lib/workflow/model";
import * as store from "../../../lib/workflow/store";

interface Attempt {
  readonly file: ImportedFile;
  readonly bytes: Uint8Array;
  readonly result: ImportResult;
}

const KIND_HELP: Record<AssetKind, string> = {
  icon: "Square artboard, one drawing.",
  "horizontal-border": "The artboard is one repeat unit; copies are placed edge to edge.",
};

function tooLarge(byteLength: number): ImportResult {
  return {
    ok: false,
    issues: [
      {
        code: "FILE_TOO_LARGE",
        message: `The file is ${Math.ceil(byteLength / 1024)} KB; the limit is ${IMPORT_LIMITS.maxBytes / 1024} KB.`,
        fix: "Export without embedded previews or editor data (for example “Plain SVG” or “Optimized SVG”), or simplify the drawing.",
      },
    ],
    notes: [],
    details: { viewBox: null, colors: [], byteLength },
  };
}

function IssueItem({ issue }: { readonly issue: ImportIssue }) {
  return (
    <li className="grid gap-0.5">
      <span>
        {issue.element ? (
          <code className="text-xs">
            {issue.element}
            {issue.attribute ? ` ${issue.attribute}` : ""}
          </code>
        ) : null}
        {issue.line ? <span className="text-xs text-fg-muted"> · line {issue.line}</span> : null}
        {issue.element || issue.line ? " " : null}
        {issue.message}
      </span>
      <span className="text-fg-muted">
        <strong className="font-semibold text-fg">Fix: </strong>
        {issue.fix}
      </span>
    </li>
  );
}

/**
 * Choose the asset type and an SVG file. The file is converted in the
 * browser by the importer; previews are drawn from the converted geometry.
 * A file that fails leaves the draft (metadata and earlier artwork) untouched.
 */
export function ArtworkImport({
  kind,
  kindFixed,
  onKindChange,
  fields,
  onFields,
  error,
}: {
  readonly kind: AssetKind;
  /** The asset type cannot change after the first save. */
  readonly kindFixed: boolean;
  readonly onKindChange: (kind: AssetKind) => void;
  readonly fields: AssetFields;
  readonly onFields: (fields: AssetFields, replaced: boolean) => void;
  readonly error: string | undefined;
}) {
  const ids = useId();
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  function convert(file: ImportedFile, bytes: Uint8Array, as: AssetKind, current: AssetFields) {
    const result =
      bytes.byteLength > IMPORT_LIMITS.maxBytes
        ? tooLarge(bytes.byteLength)
        : importSvg(bytes, { kind: as });
    setAttempt({ file, bytes, result });
    if (result.ok) {
      store.stageSource(file.sha256, bytes);
      onFields(
        applyImport(current, result, file, new Date().toISOString()),
        current.artwork !== null,
      );
    }
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > IMPORT_LIMITS.maxBytes) {
        // Checked before reading or parsing anything.
        setAttempt({
          file: { fileName: file.name, sha256: "", byteLength: file.size },
          bytes: new Uint8Array(),
          result: tooLarge(file.size),
        });
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const sha256 = await sha256Hex(bytes);
      convert({ fileName: file.name, sha256, byteLength: bytes.byteLength }, bytes, kind, fields);
    } finally {
      setBusy(false);
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void choose(event.dataTransfer.files[0]);
  }

  const result = attempt?.result;
  const viewBox = result?.details.viewBox;

  return (
    <div className="grid gap-4">
      <fieldset
        className="m-0 grid min-w-0 gap-2 border-0 p-0"
        aria-describedby={`${ids}-kind-help`}
      >
        <legend className={cx(FIELD_LABEL, "mb-1 p-0")}>Asset type</legend>
        <p id={`${ids}-kind-help`} className="text-sm text-fg-muted">
          An icon is a single square drawing, while a border file contains one horizontal repeat
          unit.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["icon", "horizontal-border"] as const).map((value) => (
            <label
              key={value}
              className={cx(
                "flex items-start gap-3 rounded-md border border-border-subtle p-3 text-sm has-checked:border-fg",
                kindFixed && value !== kind ? "opacity-60" : "cursor-pointer",
              )}
            >
              <input
                type="radio"
                name={`${ids}-kind`}
                className="mt-0.5 size-4.5 accent-accent"
                value={value}
                checked={kind === value}
                disabled={kindFixed && value !== kind}
                onChange={() => {
                  onKindChange(value);
                  // Convert the same file again for the new type.
                  if (attempt && attempt.bytes.byteLength > 0) {
                    convert(attempt.file, attempt.bytes, value, fields);
                  }
                }}
              />
              <span className="grid gap-0.5">
                <strong>{KIND_LABEL[value]}</strong>
                <span className="text-fg-muted">{KIND_HELP[value]}</span>
              </span>
            </label>
          ))}
        </div>
        {kindFixed ? (
          <span className={FIELD_HELP}>The type is fixed after the first save.</span>
        ) : null}
      </fieldset>

      <div
        className={cx(
          "grid justify-items-start gap-2 rounded-lg border-2 border-dashed p-4",
          dragging ? "border-accent bg-fill" : "border-border-control",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <label htmlFor="field-artwork" className={FIELD_LABEL}>
          SVG file{" "}
          <span className="font-normal text-fg-muted">
            ({fields.artwork ? "choose another file to replace the artwork" : "required to submit"})
          </span>
        </label>
        <input
          id="field-artwork"
          type="file"
          accept=".svg,image/svg+xml"
          className="max-w-full text-sm file:mr-3 file:min-h-10 file:cursor-pointer file:rounded-md file:border file:border-border-control file:bg-surface-raised file:px-3 file:font-semibold file:text-fg"
          aria-describedby={`${ids}-file-help${error ? " field-artwork-error" : ""}`}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <span id={`${ids}-file-help`} className={FIELD_HELP}>
          Or drop a file here. Up to {IMPORT_LIMITS.maxBytes / 1024} KB. Filled shapes in one color;
          see the <a href="#svg-guide">export settings</a>.
        </span>
        {busy ? <span className="text-sm text-fg-muted">Checking the file…</span> : null}
      </div>
      {error ? (
        <span id="field-artwork-error" className={STATUS_ERROR}>
          <span aria-hidden="true">! </span>
          {error}
        </span>
      ) : null}

      {attempt && result ? (
        <section
          aria-live="polite"
          aria-labelledby={`${ids}-result`}
          className={cx(
            "grid gap-3 rounded-lg border-2 px-4 py-3 text-sm",
            result.ok ? "border-success-text bg-success-subtle" : "border-danger bg-surface-raised",
          )}
        >
          <h3 id={`${ids}-result`} className={cx("text-base", result.ok ? "" : "text-danger-text")}>
            {result.ok
              ? `✓ Converted ${attempt.file.fileName}`
              : `! ${attempt.file.fileName} could not be converted (${result.issues.length} problem${result.issues.length === 1 ? "" : "s"})`}
          </h3>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 [&_dd]:m-0 [&_dt]:text-fg-muted">
            <dt>viewBox</dt>
            <dd className="font-mono text-xs">
              {viewBox
                ? `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`
                : "Not found"}
            </dd>
            <dt>Foreground</dt>
            <dd className="flex flex-wrap items-center gap-2">
              {result.details.colors.length === 0
                ? "None found"
                : result.details.colors.map((color) => (
                    <span
                      key={color}
                      className="inline-flex items-center gap-1.5 font-mono text-xs"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block size-4 rounded-sm border border-border"
                        style={{ background: color }}
                      />
                      {color}
                    </span>
                  ))}
            </dd>
            {result.ok ? (
              <>
                <dt>Shapes</dt>
                <dd>
                  {[
                    [result.artwork.counts.rect, "rectangle"],
                    [result.artwork.counts.circle, "circle"],
                    [result.artwork.counts.polygon, "polygon"],
                  ]
                    .filter(([count]) => Number(count) > 0)
                    .map(([count, name]) => `${count} ${name}${count === 1 ? "" : "s"}`)
                    .join(", ")}
                </dd>
              </>
            ) : null}
          </dl>
          {result.ok ? (
            <p className="m-0">
              The preview below is drawn from the converted shapes. Your other details are
              unchanged.
            </p>
          ) : (
            <>
              <ul className="m-0 grid gap-2 pl-5">
                {result.issues.map((issue, index) => (
                  <IssueItem key={index} issue={issue} />
                ))}
              </ul>
              <p className="m-0 font-semibold">
                {fields.artwork
                  ? "Nothing was changed: your previous artwork and all details are kept."
                  : "Nothing was saved. Correct the file and choose it again."}
              </p>
            </>
          )}
          {result.notes.length > 0 ? (
            <ul className="m-0 grid gap-1 pl-5 text-fg-muted">
              {result.notes.map((note, index) => (
                <li key={index}>
                  {note.element ? <code className="text-xs">{note.element}</code> : null}{" "}
                  {note.message}
                </li>
              ))}
            </ul>
          ) : null}
          {!result.ok && attempt.bytes.byteLength > 0 ? (
            <button
              type="button"
              className={buttonClass("secondary", "sm", "w-fit")}
              onClick={() => setAttempt(null)}
            >
              Dismiss
            </button>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
