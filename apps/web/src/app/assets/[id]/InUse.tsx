import type { ReactNode } from "react";
import { Label } from "../../../components/LanguagePreview";
import { cx } from "../../../components/ui";
import { borderFill, iconFill, inkOn } from "../../../lib/artwork";
import type { BorderEntry, IconEntry } from "../../../lib/catalog";

/** One layout example. The mock-up is a picture: its controls and text are not real. */
function Example({
  caption,
  label,
  className,
  children,
}: {
  readonly caption: string;
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <figure className={cx("m-0 flex min-w-0 flex-col", className)}>
      <div role="img" aria-label={label} className="grid flex-1">
        {children}
      </div>
      <figcaption className="mt-2.5 text-sm text-fg-muted">{caption}</figcaption>
    </figure>
  );
}

function Section({ children }: { readonly children: ReactNode }) {
  return (
    <section className="container-page py-12 lg:py-18" aria-labelledby="in-use-title">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="in-use-title">
          <Label id="In use" />
        </h2>
        <p className="text-sm text-fg-muted">Layout examples with placeholder text.</p>
      </div>
      <div className="grid gap-x-6 gap-y-8 md:grid-cols-12">{children}</div>
    </section>
  );
}

/** A border on a page header, an invitation and a certificate, in the chosen color. */
export function BorderInUse({
  entry,
  color,
}: {
  readonly entry: BorderEntry;
  readonly color: string;
}) {
  const ink = inkOn(color);
  const strip = <div className="h-4 flex-none" style={borderFill(entry, color)} />;
  return (
    <Section>
      <Example
        caption="Page header"
        label={`${entry.nameEn} along the lower edge of a page header`}
        className="md:col-span-12"
      >
        <div style={{ backgroundColor: color, color: ink }}>
          <div className="flex flex-wrap items-end justify-between gap-6 px-5 pt-16 pb-6 sm:px-10 sm:pt-28 sm:pb-10">
            <span className="example-display">
              Community
              <br />
              events
            </span>
            <span className="max-w-[26ch] text-base">
              Workshops, talks and open studios for students and makers.
            </span>
          </div>
          <div className="h-4 sm:h-6" style={borderFill(entry, ink)} />
        </div>
      </Example>
      <Example
        caption="Invitation"
        label={`${entry.nameEn} above and below the text of an invitation`}
        className="md:col-span-5"
      >
        <div
          className="grid place-items-center px-6 py-8 sm:p-12"
          style={{ backgroundColor: color }}
        >
          <div className="example-paper flex aspect-5/7 w-full max-w-85 flex-col justify-between p-4">
            {strip}
            <div className="px-2 text-center">
              <p className="text-sm">You are invited to a</p>
              <p className="my-4 text-3xl leading-tight font-medium tracking-[-0.04em] sm:text-4xl">
                Garden
                <br />
                gathering
              </p>
              <p className="text-sm">
                Saturday at five
                <br />
                The courtyard
              </p>
            </div>
            {strip}
          </div>
        </div>
      </Example>
      <Example
        caption="Certificate"
        label={`${entry.nameEn} above and below the text of a certificate`}
        className="md:col-span-7"
      >
        <div className="grid place-items-center bg-canvas px-5 py-8 sm:p-10">
          <div className="example-paper flex w-full max-w-150 flex-col">
            {strip}
            <div className="px-6 py-8 sm:px-10 sm:py-12">
              <p className="text-sm opacity-75">Certificate of participation</p>
              <p className="mt-2 mb-10 text-3xl leading-tight font-medium tracking-[-0.035em] sm:mb-14 sm:text-4xl">
                Student name
              </p>
              <div className="flex gap-6 text-sm">
                <span className="flex-1 border-t border-current pt-2 opacity-75">Date</span>
                <span className="flex-1 border-t border-current pt-2 opacity-75">Signature</span>
              </div>
            </div>
            {strip}
          </div>
        </div>
      </Example>
    </Section>
  );
}

/** An icon on a sign and in controls or headings, in the chosen color. */
export function IconInUse({ entry, color }: { readonly entry: IconEntry; readonly color: string }) {
  const ink = inkOn(color);
  const word = entry.exampleAction;
  const icon = (size: string, paint: string) => (
    <span className={cx("flex-none", size)} style={iconFill(entry, paint)} />
  );
  return (
    <Section>
      <Example
        caption="Sign"
        label={`${entry.nameEn} large on a colored sign`}
        className="md:col-span-7"
      >
        <div
          className="flex min-h-64 flex-wrap items-end justify-between gap-8 p-6 sm:min-h-96 sm:p-10"
          style={{ backgroundColor: color, color: ink }}
        >
          <span className="example-display">{word ?? "Reading room"}</span>
          {icon("size-28 sm:size-44", ink)}
        </div>
      </Example>
      <Example
        caption={word === null ? "Beside headings, as decoration" : "Buttons and menu"}
        label={
          word === null
            ? `${entry.nameEn} beside headings`
            : `${entry.nameEn} in a button with text, a button without text, and a menu row`
        }
        className="md:col-span-5"
      >
        <div className="grid place-items-center bg-canvas p-6 sm:p-10">
          <div className="example-paper grid w-full max-w-85 gap-6 p-6">
            {word === null ? (
              ["Opening hours", "Collections", "Visit us"].map((heading) => (
                <span
                  key={heading}
                  className="flex items-center gap-3 border-b border-current/15 pb-5 text-lg font-medium last:border-0 last:pb-0"
                >
                  {icon("size-6", color)}
                  {heading}
                </span>
              ))
            ) : (
              <>
                <span className="flex gap-3">
                  <span
                    className="inline-flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-medium"
                    style={{ backgroundColor: color, color: ink }}
                  >
                    {icon("size-5", ink)}
                    {word}
                  </span>
                  <span className="grid size-11 place-items-center rounded-md border border-current/25">
                    {icon("size-5", color)}
                  </span>
                </span>
                <span className="grid text-sm">
                  <span className="flex min-h-12 items-center gap-3 border-t border-current/15">
                    {icon("size-6", color)}
                    {word}
                  </span>
                  <span className="flex min-h-12 items-center border-t border-current/15 pl-9">
                    Rename
                  </span>
                  <span className="flex min-h-12 items-center border-t border-current/15 pl-9">
                    Share
                  </span>
                </span>
              </>
            )}
          </div>
        </div>
      </Example>
    </Section>
  );
}
