import { useLocale, useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { renderLoader } from "kbach-khmer";
import { borderFill, iconFill, inkOn, patternFill } from "../lib/artwork";
import {
  displayName,
  type BorderEntry,
  type CatalogEntry,
  type IconEntry,
  type LoaderEntry,
  type PatternEntry,
} from "../lib/catalog";
import { LoaderArt } from "./LoaderArt";
import { cx } from "./ui";

/** One layout example. The mock-up is a picture: its controls and text are not real. */
export interface UseExample {
  readonly id: string;
  readonly caption: string;
  /** What the picture shows, for assistive technology. */
  readonly label: string;
  /** Its columns when all examples are shown together. */
  readonly span: string;
  readonly picture: ReactNode;
}

function Example({
  example: { caption, label, picture },
  className,
}: {
  readonly example: UseExample;
  readonly className?: string;
}) {
  return (
    <figure className={cx("m-0 flex min-w-0 flex-col", className)}>
      <div role="img" aria-label={label} className="grid flex-1 forced-color-adjust-none">
        {picture}
      </div>
      <figcaption className="mt-2 text-small text-fg-muted">{caption}</figcaption>
    </figure>
  );
}

type Text = ReturnType<typeof useTranslations<"catalog.use">>;

const br = () => <br />;

/** A border on a page header, an invitation and a certificate, in the chosen color. */
function borderExamples(entry: BorderEntry, name: string, color: string, t: Text): UseExample[] {
  const ink = inkOn(color);
  // A flat border stays a slim band; a tall one gets room for its detail.
  const { width, height } = entry.asset.repeatUnit;
  const unit = { "--unit": height / width } as CSSProperties;
  const strip = (
    <div className="use-strip flex-none" style={{ ...unit, ...borderFill(entry, color) }} />
  );
  return [
    {
      id: "header",
      caption: t("header.caption"),
      label: t("header.label", { name }),
      span: "md:col-span-12",
      picture: (
        <div style={{ backgroundColor: color, color: ink }}>
          <div className="flex flex-wrap items-end justify-between gap-6 px-5 pt-16 pb-6 sm:px-10 sm:pt-24 sm:pb-10">
            <span className="text-display font-semibold">{t.rich("header.title", { br })}</span>
            <span className="max-w-[26ch] text-body">{t("header.text")}</span>
          </div>
          <div className="use-strip" style={{ ...unit, ...borderFill(entry, ink) }} />
        </div>
      ),
    },
    {
      id: "invitation",
      caption: t("invitation.caption"),
      label: t("invitation.label", { name }),
      span: "md:col-span-5",
      picture: (
        <div
          className="grid place-items-center px-6 py-8 sm:p-12"
          style={{ backgroundColor: color }}
        >
          <div className="example-paper flex aspect-5/7 w-full max-w-85 flex-col justify-between p-4">
            {strip}
            <div className="px-2 text-center">
              <p className="text-small">{t("invitation.intro")}</p>
              <p className="my-4 text-heading font-medium sm:text-title">
                {t.rich("invitation.title", { br })}
              </p>
              <p className="text-small">{t.rich("invitation.place", { br })}</p>
            </div>
            {strip}
          </div>
        </div>
      ),
    },
    {
      id: "certificate",
      caption: t("certificate.caption"),
      label: t("certificate.label", { name }),
      span: "md:col-span-7",
      picture: (
        <div className="grid place-items-center bg-canvas px-5 py-8 sm:p-10">
          <div className="example-paper flex w-full max-w-150 flex-col">
            {strip}
            <div className="px-6 py-8 sm:px-10 sm:py-12">
              <p className="text-small opacity-75">{t("certificate.title")}</p>
              <p className="mt-2 mb-10 text-heading font-medium sm:mb-12 sm:text-title">
                {t("certificate.name")}
              </p>
              <div className="flex gap-6 text-small">
                <span className="flex-1 border-t border-current pt-2 opacity-75">
                  {t("certificate.date")}
                </span>
                <span className="flex-1 border-t border-current pt-2 opacity-75">
                  {t("certificate.signature")}
                </span>
              </div>
            </div>
            {strip}
          </div>
        </div>
      ),
    },
  ];
}

/** A pattern on a book cover and at the head of a card, in the chosen color. */
function patternExamples(entry: PatternEntry, name: string, color: string, t: Text): UseExample[] {
  const ink = inkOn(color);
  return [
    {
      id: "cover",
      caption: t("cover.caption"),
      label: t("cover.label", { name }),
      span: "md:col-span-7",
      picture: (
        <div
          className="use-pattern grid min-h-72 place-items-center p-8 sm:min-h-96"
          style={{ backgroundColor: color, ...patternFill(entry, ink) }}
        >
          {/* Text needs a plain ground of its own. */}
          <div
            className="grid gap-2 border border-current px-8 py-6 text-center"
            style={{ backgroundColor: color, color: ink }}
          >
            <span className="text-title font-semibold">{t("cover.title")}</span>
            <span className="text-small">{t("cover.text")}</span>
          </div>
        </div>
      ),
    },
    {
      id: "card",
      caption: t("card.caption"),
      label: t("card.label", { name }),
      span: "md:col-span-5",
      picture: (
        <div className="grid place-items-center bg-canvas p-6 sm:p-10">
          <div className="example-paper grid w-full max-w-85">
            <div className="use-pattern h-40" style={patternFill(entry, color)} />
            <div className="grid gap-1 p-6">
              <span className="text-subheading font-medium">{t("card.title")}</span>
              <span className="text-small">{t("card.text")}</span>
            </div>
          </div>
        </div>
      ),
    },
  ];
}

/** An icon on a sign and in controls or headings, in the chosen color. */
function iconExamples(entry: IconEntry, name: string, color: string, t: Text): UseExample[] {
  const ink = inkOn(color);
  // A published icon has no example word of its own, only a placeholder.
  const word =
    entry.exampleAction !== null && entry.publication ? t("controls.action") : entry.exampleAction;
  const icon = (size: string, paint: string) => (
    <span className={cx("flex-none", size)} style={iconFill(entry, paint)} />
  );
  return [
    {
      id: "sign",
      caption: t("sign.caption"),
      label: t("sign.label", { name }),
      span: "md:col-span-7",
      picture: (
        <div
          className="flex min-h-64 flex-wrap items-end justify-between gap-8 p-6 sm:min-h-96 sm:p-10"
          style={{ backgroundColor: color, color: ink }}
        >
          <span className="text-display font-semibold">{word ?? t("sign.text")}</span>
          {icon("size-28 sm:size-44", ink)}
        </div>
      ),
    },
    {
      id: "controls",
      caption: word === null ? t("headings.caption") : t("controls.caption"),
      label: word === null ? t("headings.label", { name }) : t("controls.label", { name }),
      span: "md:col-span-5",
      picture: (
        <div className="grid place-items-center bg-canvas p-6 sm:p-10">
          <div className="example-paper grid w-full max-w-85 gap-6 p-6">
            {word === null ? (
              (["hours", "collections", "visit"] as const).map((heading) => (
                <span
                  key={heading}
                  className="flex items-center gap-3 border-b border-current/15 pb-5 text-subheading font-medium last:border-0 last:pb-0"
                >
                  {icon("size-6", color)}
                  {t(`headings.${heading}`)}
                </span>
              ))
            ) : (
              <>
                <span className="flex gap-3">
                  <span
                    className="inline-flex min-h-control items-center gap-2 rounded-control px-4 text-small font-medium"
                    style={{ backgroundColor: color, color: ink }}
                  >
                    {icon("size-5", ink)}
                    {word}
                  </span>
                  <span className="grid size-control place-items-center rounded-control border border-current/25">
                    {icon("size-5", color)}
                  </span>
                </span>
                <span className="grid text-small">
                  <span className="flex min-h-control items-center gap-3 border-t border-current/15">
                    {icon("size-6", color)}
                    {word}
                  </span>
                  <span className="flex min-h-control items-center border-t border-current/15 pl-8">
                    {t("controls.rename")}
                  </span>
                  <span className="flex min-h-control items-center border-t border-current/15 pl-8">
                    {t("controls.share")}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>
      ),
    },
  ];
}

/** The size and speed chosen for a loader. */
export interface LoaderSettings {
  readonly size: number;
  readonly duration?: number | undefined;
}

/**
 * A loader on a page that waits, and on a card where work goes on, in the chosen
 * color and speed. The page shows the chosen size too; the card has its own.
 */
function loaderExamples(
  entry: LoaderEntry,
  name: string,
  color: string,
  t: Text,
  settings: LoaderSettings | undefined,
): UseExample[] {
  const { asset } = entry;
  const speed = settings?.duration === undefined ? {} : { duration: settings.duration };
  const { width, height } = renderLoader(asset, settings ? { size: settings.size } : {});
  const steps = asset.parts.some(({ step }) => step);
  return [
    {
      id: "waiting",
      caption: t("waiting.caption"),
      label: t("waiting.label", { name }),
      span: "md:col-span-7",
      picture: (
        <div className="grid min-h-64 grid-cols-[minmax(0,1fr)] content-center justify-items-center gap-4 bg-canvas p-6 sm:min-h-96">
          <div className="max-w-full" style={{ width, aspectRatio: `${width} / ${height}` }}>
            <LoaderArt asset={asset} color={color} {...speed} className="size-full" />
          </div>
          <span className="text-small">{t("waiting.text")}</span>
        </div>
      ),
    },
    {
      id: "work",
      caption: steps ? t("work.captionProgress") : t("work.caption"),
      label: steps ? t("work.labelProgress", { name }) : t("work.label", { name }),
      span: "md:col-span-5",
      picture: (
        <div className="grid place-items-center bg-canvas p-6 sm:p-10">
          <div className="example-paper grid w-full max-w-85 gap-4 p-6">
            <span className="text-subheading font-medium">{t("work.title")}</span>
            <LoaderArt
              asset={asset}
              color={color}
              {...speed}
              value={steps ? 60 : undefined}
              className="h-20 w-full"
            />
            <span className="flex justify-between border-t border-current/15 pt-4 text-small">
              <span>{t("work.file")}</span>
              {steps ? <span className="tabular-nums">60%</span> : null}
            </span>
          </div>
        </div>
      ),
    },
  ];
}

export function useLayoutExamples(
  entry: CatalogEntry,
  color: string,
  settings?: LoaderSettings,
): UseExample[] {
  const t = useTranslations("catalog.use");
  const { name } = displayName(entry, useLocale());
  if (entry.kind === "pattern") return patternExamples(entry, name, color, t);
  if (entry.kind === "loader") return loaderExamples(entry, name, color, t, settings);
  return entry.kind === "border"
    ? borderExamples(entry, name, color, t)
    : iconExamples(entry, name, color, t);
}

/** Every example side by side, for a page about one piece. */
export function InUseGrid({
  entry,
  color,
}: {
  readonly entry: CatalogEntry;
  readonly color: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-8 max-[15rem]:wrap-anywhere md:grid-cols-12">
      {useLayoutExamples(entry, color).map((example) => (
        <Example key={example.id} example={example} className={example.span} />
      ))}
    </div>
  );
}

/** One example at a time, for the asset page's stage. */
export function InUseStage({
  entry,
  color,
  settings,
  shown,
}: {
  readonly entry: CatalogEntry;
  readonly color: string;
  readonly settings: LoaderSettings;
  readonly shown: string;
}) {
  const examples = useLayoutExamples(entry, color, settings);
  const example = examples.find(({ id }) => id === shown) ?? examples[0];
  return example ? (
    <div
      role="img"
      aria-label={example.label}
      data-example={example.id}
      className="grid forced-color-adjust-none"
    >
      {example.picture}
    </div>
  ) : null;
}
