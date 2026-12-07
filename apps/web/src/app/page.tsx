import Link from "next/link";
import { renderBorder } from "kbach-khmer";
import { BorderStrip } from "../components/BorderStrip";
import { CodeBlock } from "../components/CodeBlock";
import { HeroDemo } from "../components/HeroDemo";
import { CARD, EYEBROW, badgeClass, buttonClass, cx } from "../components/ui";
import { BORDERS } from "../lib/catalog";
import { javascriptSnippet } from "../lib/snippets";

const FEATURES = [
  {
    title: "Framework independent",
    body: "Pure functions that return SVG and CSS values. No DOM access, so the same call works in plain JavaScript, Vue, React or on a server.",
  },
  {
    title: "Review before release",
    body: "Artwork is meant to enter the catalog only after a documented cultural and technical review. Every asset shows its review status.",
  },
  {
    title: "Copy what you see",
    body: "The playground generates code, SVG and PNG from the same settings as the preview, so what you export matches what you tested.",
  },
] as const;

const SECTION = "border-border-subtle border-t py-16";
const SECTION_HEADER = "mb-10 grid max-w-md gap-3";
const SPLIT =
  "container-page grid grid-cols-[minmax(0,1fr)] items-start gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]";

export default function HomePage() {
  const [first] = BORDERS;
  if (!first) throw new Error("The catalog is empty.");
  const demo = renderBorder(first.asset, { motifSize: 32 });
  const code = javascriptSnippet(first, { color: first.asset.color.default, motifSize: 32 });

  return (
    <>
      <section
        className="relative overflow-hidden py-12 md:pt-20 md:pb-16"
        aria-labelledby="hero-title"
      >
        <div className="container-page grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
          <div className="grid justify-items-start gap-6">
            <span className={badgeClass("warning")}>Pre-release · test patterns only</span>
            <h1 id="hero-title" className="max-w-[14ch]">
              Khmer ornament for digital interfaces
            </h1>
            <p className="max-w-[46ch] text-lg text-fg-muted">
              KhmerCanvas is a catalog of Khmer design assets for websites and apps. Its first
              collection, Kbach Khmer, is a JavaScript library of ornamental borders. Reviewed Khmer
              artwork is not in yet, so every pattern here is a labelled test fixture.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/catalog" className={buttonClass("secondary")}>
                Browse the catalog
              </Link>
              <Link href="/docs" className={buttonClass("ghost")}>
                Read the docs
              </Link>
            </div>
          </div>

          <HeroDemo entry={first} />
        </div>
      </section>

      <section className={SECTION} aria-labelledby="features-title">
        <div className="container-page">
          <div className={SECTION_HEADER}>
            <span className={EYEBROW}>How it is built</span>
            <h2 id="features-title">Small, predictable and honest about its content</h2>
          </div>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-4 p-0">
            {FEATURES.map((feature) => (
              <li key={feature.title} className={cx(CARD, "grid content-start gap-2 p-6")}>
                <h3 className="text-lg">{feature.title}</h3>
                <p className="text-fg-muted">{feature.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={SECTION} aria-labelledby="usage-title">
        <div className={SPLIT}>
          <div className="grid gap-4">
            <span className={EYEBROW}>Use it</span>
            <h2 id="usage-title">One call, plain CSS output</h2>
            <p className="text-fg-muted">
              <code>renderBorder</code> returns a single repeat tile as SVG and the CSS background
              values to repeat it. Set them on any element. Borders are decorative, so hide them
              from assistive technology.
            </p>
            <div className={cx(CARD, "overflow-hidden")}>
              <BorderStrip render={demo} />
              <div className="grid gap-2 px-6 py-8">
                <strong>Your content</strong>
                <span className="text-fg-muted">
                  The strip above is the result of the code on this page.
                </span>
              </div>
              <BorderStrip render={demo} />
            </div>
          </div>
          <CodeBlock code={code} title="main.js" label="JavaScript example" />
        </div>
      </section>

      <section className={SECTION} aria-labelledby="status-title">
        <div className={SPLIT}>
          <div className="grid gap-4">
            <span className={EYEBROW}>Project status</span>
            <h2 id="status-title">What exists today</h2>
            <p className="text-fg-muted">
              The first version of the website, built on the same library you would install.
            </p>
          </div>
          <ul className="m-0 grid list-none gap-3 p-0">
            {[
              [
                "success",
                "Ready",
                "Horizontal border engine with CSS and SVG output, validated asset contract.",
              ],
              [
                "success",
                "Ready",
                "Catalog, playground, SVG and PNG export, and documentation on this site.",
              ],
              ["warning", "Not yet", "Reviewed Khmer artwork, Khmer names and cultural notes."],
              [
                "warning",
                "Not yet",
                "A published npm package and a decided code and artwork license.",
              ],
              [
                "neutral",
                "Later",
                "Khmer-language interface, contributor accounts and review tools.",
              ],
            ].map(([tone, label, text]) => (
              <li key={text} className="grid grid-cols-[auto_1fr] items-baseline gap-3">
                <span className={badgeClass(tone as "success" | "warning" | "neutral")}>
                  {label}
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
