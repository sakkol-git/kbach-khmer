"use client";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useRef,
  useState,
  ViewTransition,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ArtworkDrawing } from "../../../components/ArtworkDrawing";
import { CopyButton } from "../../../components/CopyButton";
import { InUseStage, useLayoutExamples } from "../../../components/InUse";
import { WallColorScope } from "../../../components/Wall";
import { SELECT_QUIET, TAB, TAB_LIST, buttonClass, cx } from "../../../components/ui";
import {
  entryDrawing,
  entryRepeat,
  floodStyle,
  inheritedMask,
  inkOn,
  inkTheme,
  patternUnit,
  pieceFile,
  shownInk,
} from "../../../lib/artwork";
import { artTransition, displayName, type CatalogEntry } from "../../../lib/catalog";
import { playgroundHref } from "../../../lib/playground-link";
import { useHydrated } from "../../../lib/useHydrated";

const VIEWS = ["finished", "drawing", "use"] as const;
type View = (typeof VIEWS)[number];

const BACKGROUNDS = ["auto", "color", "grid", "light", "dark"] as const;
type Background = (typeof BACKGROUNDS)[number];

/**
 * The workbench: one stage with three views of the same piece, finished, as a
 * drawing and in use. Color, size and background carry across all of them, and
 * none of the preview tools affect exports.
 */
export function Stage({
  entry,
  breadcrumb,
  actual,
  color,
  size,
  duration,
  invalid,
  finished,
  paused = false,
  tools,
}: {
  readonly entry: CatalogEntry;
  readonly breadcrumb: ReactNode;
  /** The artwork at actual size. */
  readonly actual: ReactNode;
  readonly color: string;
  readonly size: number;
  /** The cycle of a loader, when it is not the loader's own. */
  readonly duration?: number | undefined;
  readonly invalid: boolean;
  /** The finished view of a piece that is not a plain picture, in this color. */
  readonly finished?: (ink: string) => ReactNode;
  /** Hold a moving piece still. */
  readonly paused?: boolean;
  /** More buttons beside the preview tools. */
  readonly tools?: ReactNode;
}) {
  const t = useTranslations("asset.stage");
  const { name } = displayName(entry, useLocale());
  const [view, setView] = useState<View>("finished");
  // Only a change fades in: at first the artwork moves here from the catalog.
  const [changed, setChanged] = useState(false);
  const [example, setExample] = useState("");
  const [background, setBackground] = useState<Background>("auto");
  const [scale, setScale] = useState(1);
  const hydrated = useHydrated();
  // Keep catalog search terms out of shared links, but retain them for the breadcrumb.
  const href = hydrated
    ? location.origin +
      location.pathname +
      "?color=" +
      color.slice(1) +
      "&size=" +
      size +
      (duration === undefined ? "" : "&duration=" + duration)
    : "";
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (invalid) return;
    // Once a drag rests: Safari stops the page at 100 changes in 10 seconds.
    const timer = setTimeout(() => {
      const url = new URL(location.href);
      // Someone who goes back at once is already at another address.
      if (url.pathname !== playgroundHref(entry.id)) return;
      url.searchParams.set("color", color.slice(1));
      url.searchParams.set("size", String(size));
      if (duration === undefined) url.searchParams.delete("duration");
      else url.searchParams.set("duration", String(duration));
      if (url.href !== location.href) history.replaceState(null, "", url);
    }, 300);
    return () => clearTimeout(timer);
  }, [entry.id, color, size, duration, invalid]);

  // The use examples bring their own grounds, so a filled stage would hide them.
  const flood = background === "color" && view !== "use";
  const ink = flood ? inkOn(color) : color;
  // On a ground of the visitor's own choice the color stays exact, to test it there.
  const exact = flood || background === "light" || background === "dark";
  const theme = background === "light" || background === "dark" ? background : inkTheme(ink);
  const shown = exact ? ink : shownInk(ink);
  const surface = cx(
    "bg-canvas",
    flood && "art-flood",
    background === "grid" && view !== "use" && "canvas-grid",
  );
  const style = {
    ...(flood ? floodStyle(color) : {}),
    "--art-ink": shown,
    // The file the catalog shows too, once for the stage and the actual sizes.
    "--art": `url("${pieceFile(entry, "drawing.svg")}")`,
  } as CSSProperties;
  const lighter =
    shown === ink ? null : (
      <p className="in-dark-theme text-small text-fg-muted">{t("lighter", { color })}</p>
    );
  const examples = useLayoutExamples(entry, color);
  const picked = examples.some(({ id }) => id === example) ? example : (examples[0]?.id ?? "");

  const artwork =
    view === "drawing" ? (
      <ArtworkDrawing
        drawing={entryDrawing(entry)}
        repeat={entryRepeat(entry)}
        name={name}
        color={ink}
      />
    ) : view === "use" ? (
      <div className="px-gutter">
        <InUseStage entry={entry} color={color} settings={{ size, duration }} shown={picked} />
      </div>
    ) : entry.kind === "loader" ? (
      finished?.(ink)
    ) : (
      <div
        className={`art-${entry.kind}`}
        role="img"
        aria-label={t("art", { name, color })}
        style={{
          ...(entry.kind === "pattern" ? patternUnit(entry.asset.repeatUnit) : {}),
          ...inheritedMask(entryRepeat(entry)),
          backgroundColor: "var(--art-ink)",
        }}
      />
    );

  return (
    <section
      aria-label={t("label")}
      className={cx("art-theme art-stage", surface)}
      data-theme={theme}
      data-background={background}
      data-view={view}
      data-paused={paused || undefined}
      style={style}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-5">
        <WallColorScope color={color}>{breadcrumb}</WallColorScope>
        <div role="group" aria-label={t("view")} className={TAB_LIST}>
          {VIEWS.map((id) => (
            <button
              key={id}
              type="button"
              className={TAB}
              aria-pressed={view === id}
              onClick={() => {
                setView(id);
                setChanged(true);
              }}
            >
              {t(`views.${id}`)}
            </button>
          ))}
        </div>
      </div>
      <ViewTransition name={artTransition(entry.id)} share="art" default="none">
        <div
          key={view === "use" ? picked : view}
          className={cx("art-stage-main", changed && "soft-in")}
        >
          {artwork}
        </div>
      </ViewTransition>
      {view === "use" ? (
        <div className="pt-3 pb-4">
          <div role="group" aria-label={t("example")} className={TAB_LIST}>
            {examples.map(({ id, caption }) => (
              <button
                key={id}
                type="button"
                className={TAB}
                aria-pressed={id === picked}
                onClick={() => setExample(id)}
              >
                {caption}
              </button>
            ))}
          </div>
          <p className="pt-2 text-small text-fg-muted">
            {t(picked === "waiting" ? "exampleNote" : "exampleNoteOwnSize")}
          </p>
          {/* The other examples bring their own ground, so their color stays exact. */}
          {picked === "waiting" && lighter}
        </div>
      ) : (
        <>
          <div>
            {lighter}
            {flood ? null : actual}
          </div>
          <div className="-ml-2 flex flex-wrap items-center pt-3 pb-4">
            <select
              aria-label={t("background.label")}
              className={SELECT_QUIET}
              value={background}
              onChange={(event) => {
                const next = BACKGROUNDS.find((option) => option === event.target.value);
                if (next) setBackground(next);
              }}
            >
              {BACKGROUNDS.map((option) => (
                <option key={option} value={option}>
                  {t(`background.${option}`)}
                </option>
              ))}
            </select>
            {tools}
            <button
              type="button"
              onClick={() => {
                setScale(1);
                dialog.current?.showModal();
              }}
              className={buttonClass("ghost", "standard", "px-2!")}
            >
              {t("expand")}
            </button>
            <CopyButton
              disabled={!href || invalid}
              text={href}
              label={t("link")}
              size="standard"
              className="px-2!"
            >
              {t("copyLink")}
            </CopyButton>
          </div>
        </>
      )}
      <dialog
        ref={dialog}
        aria-label={t("expanded")}
        className={cx("m-0 h-dvh max-h-dvh w-screen max-w-full text-fg", surface)}
      >
        <div className="flex h-full flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <label className="text-small">
              {t("zoom")}{" "}
              <select
                className={SELECT_QUIET}
                value={scale}
                onChange={(event) => setScale(Number(event.target.value))}
              >
                {[1, 1.5, 2, 3].map((s) => (
                  <option key={s} value={s}>
                    {s * 100}%
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className={buttonClass("secondary")}
              onClick={() => dialog.current?.close()}
            >
              {t("close")}
            </button>
          </div>
          <div
            className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-center-safe overflow-auto"
            tabIndex={0}
            role="region"
            aria-label={t("zoomed")}
          >
            <div style={{ zoom: scale }}>{artwork}</div>
          </div>
        </div>
      </dialog>
    </section>
  );
}
