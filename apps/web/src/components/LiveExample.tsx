"use client";

import { useTranslations } from "next-intl";
import { useId, useMemo, useState } from "react";
import { KbachKhmerError } from "kbach-khmer";
import { stageTheme } from "../lib/artwork";
import {
  ExampleError,
  importsFor,
  parseCall,
  runCall,
  type LiveCall,
  type LiveResult,
  type LiveSample,
} from "../lib/live-example";
import { Code } from "./Code";
import { CODE_BAR, CODE_FRAME } from "./CodeBlock";
import { CopyButton } from "./CopyButton";
import { STATUS_ERROR, buttonClass } from "./ui";

type Outcome =
  | { readonly ok: true; readonly call: LiveCall; readonly result: LiveResult }
  | { readonly ok: false; readonly problem: ExampleError | KbachKhmerError | null };

function evaluate(source: string, samples: readonly LiveSample[]): Outcome {
  try {
    const call = parseCall(source);
    return { ok: true, call, result: runCall(call, samples) };
  } catch (error) {
    const known = error instanceof KbachKhmerError || error instanceof ExampleError;
    return { ok: false, problem: known ? error : null };
  }
}

function Problem({ of }: { readonly of: ExampleError | KbachKhmerError | null }) {
  const t = useTranslations("docsNav.live.error");
  if (of === null) return t("failed");
  if (of instanceof ExampleError) return t(of.key, of.values);
  // The library's own words, as a developer would see them.
  return (
    <span lang="en">
      {of.code}: {of.message}
    </span>
  );
}

function Result({ result, color }: { readonly result: LiveResult; readonly color: string }) {
  const t = useTranslations("docsNav.live");
  const theme = stageTheme(color);
  const name = result.entry.nameEn;
  return (
    <div
      className="art-theme grid min-h-40 grid-cols-[minmax(0,1fr)] content-center gap-3 bg-canvas py-6"
      data-theme={theme}
    >
      {result.kind === "border" ? (
        <div role="img" aria-label={t("drawn", { name })} style={result.style} />
      ) : result.kind === "pattern" ? (
        <div role="img" aria-label={t("drawn", { name })} className="h-60" style={result.style} />
      ) : result.kind === "icon" ? (
        <div
          role="img"
          aria-label={t("drawn", { name })}
          className="mx-auto max-w-full bg-contain bg-center bg-no-repeat"
          style={{ width: result.size, height: result.size, backgroundImage: result.dataUrl }}
        />
      ) : result.kind === "loader" ? (
        <div
          role="img"
          aria-label={t("drawn", { name })}
          className="mx-auto max-w-full bg-contain bg-center bg-no-repeat"
          style={{
            width: result.width,
            height: result.height,
            backgroundImage: result.dataUrl,
          }}
        />
      ) : (
        <>
          <div className="overflow-x-auto px-4" tabIndex={0} role="region" aria-label={t("file")}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL has nothing to optimize */}
            <img
              src={`data:image/svg+xml,${encodeURIComponent(result.svg)}`}
              alt={t("exported", { name })}
              width={result.width}
              height={result.height}
              className="max-w-none"
            />
          </div>
          <p className="px-4 text-caption text-fg-muted">
            {result.fileName}, {result.width} × {result.height} px
          </p>
        </>
      )}
      <p className="px-4 text-caption text-fg-muted">{t("study", { name })}</p>
    </div>
  );
}

/** Code to edit, with what it draws. The library runs it on the page. */
export function LiveExample({
  code,
  samples,
  assign,
  after = "",
  title,
}: {
  /** One library call. */
  readonly code: string;
  /** The package studies the code can name. Pass few: each one's drawing is sent to the browser. */
  readonly samples: readonly LiveSample[];
  /** What the copied code calls the result, e.g. "border". */
  readonly assign: string;
  /** Lines that follow in the copied code. */
  readonly after?: string;
  readonly title: string;
}) {
  const t = useTranslations("docsNav.live");
  const id = useId();
  const [source, setSource] = useState(code);
  const outcome = useMemo(() => evaluate(source, samples), [source, samples]);
  // The last working result stays while someone is part-way through typing.
  const [last, setLast] = useState(outcome);
  if (outcome.ok && outcome !== last) setLast(outcome);
  const shown = outcome.ok ? outcome : last;
  const imports = shown.ok ? importsFor(shown.call, samples) : "";
  const color = shown.ok
    ? typeof shown.call.options.color === "string"
      ? shown.call.options.color
      : shown.result.entry.asset.color.default
    : "#000000";
  const full = `${imports}\n\nconst ${assign} = ${source.trim().replace(/;$/, "")};\n${after ? `\n${after}\n` : ""}`;

  return (
    <div className={CODE_FRAME}>
      {shown.ok ? <Result result={shown.result} color={color} /> : null}
      <div className={`${CODE_BAR} border-t`}>
        <label htmlFor={id}>
          {title} <span className="text-fg">{t("edit")}</span>
        </label>
        <span className="flex">
          <button
            type="button"
            className={buttonClass("ghost", "compact")}
            disabled={source === code}
            onClick={() => setSource(code)}
          >
            {t("reset")}
          </button>
          <CopyButton text={full} disabled={!outcome.ok} label={t("copy", { file: title })} />
        </span>
      </div>
      <pre className="m-0 overflow-x-auto px-4 pt-4 text-small text-fg-muted">
        <Code>{imports}</Code>
      </pre>
      <div className="px-2 py-3">
        <textarea
          id={id}
          lang="en"
          className="block field-sizing-content w-full resize-none rounded-control border border-border-control bg-bg p-2 font-mono text-small text-fg"
          rows={source.split("\n").length}
          value={source}
          onChange={(event) => setSource(event.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-describedby={`${id}-message`}
          aria-invalid={!outcome.ok}
        />
        <p
          id={`${id}-message`}
          role="status"
          className={outcome.ok ? "sr-only" : `${STATUS_ERROR} px-2 pt-2`}
        >
          {outcome.ok ? t("matches") : <Problem of={outcome.problem} />}
        </p>
      </div>
      {after ? (
        <pre tabIndex={0} className="m-0 overflow-x-auto px-4 pb-4 text-small text-fg-muted">
          <Code>{after}</Code>
        </pre>
      ) : null}
    </div>
  );
}
