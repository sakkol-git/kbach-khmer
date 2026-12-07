import Link from "next/link";
import { renderBorder } from "kbach-khmer";
import { BorderStrip } from "../components/BorderStrip";
import { CodeBlock } from "../components/CodeBlock";
import { CATALOG } from "../lib/catalog";
import { javascriptSnippet } from "../lib/snippets";
import styles from "./page.module.css";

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

export default function HomePage() {
  const [first] = CATALOG;
  if (!first) throw new Error("The catalog is empty.");
  const specimens = CATALOG.map((entry) => ({
    entry,
    render: renderBorder(entry.asset, { motifSize: entry.asset.motifSize.default }),
  }));
  const demo = renderBorder(first.asset, { motifSize: 32 });
  const code = javascriptSnippet(first, { color: first.asset.color.default, motifSize: 32 });

  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={`container ${styles.heroGrid}`}>
          <div className={styles.heroCopy}>
            <span className="badge badge--warning">Pre-release · development fixtures only</span>
            <h1 id="hero-title">Khmer ornament for digital interfaces</h1>
            <p className="lead">
              Kbach Khmer is a JavaScript library and catalog for applying reviewed Khmer ornament
              to websites and apps. The rendering engine works today. Reviewed artwork has not been
              added yet, so everything shown here is a technical test pattern.
            </p>
            <div className={styles.actions}>
              <Link href="/catalog" className="button button--primary">
                Browse the catalog
              </Link>
              <Link href="/docs" className="button button--secondary">
                Read the docs
              </Link>
            </div>
          </div>

          <figure className={`card ${styles.specimen}`} aria-labelledby="specimen-caption">
            {specimens.map(({ entry, render }) => (
              <div key={entry.id} className={styles.specimenRow}>
                <div className={styles.specimenCaption}>
                  <span>{entry.nameEn}</span>
                  <span>{render.motifSize}px motif</span>
                </div>
                <div className="canvas" style={{ padding: "var(--space-3)" }}>
                  <BorderStrip render={render} label={`${entry.nameEn}, repeated horizontally`} />
                </div>
              </div>
            ))}
            <figcaption id="specimen-caption" className={styles.specimenNote}>
              Development fixtures rendered live by the library. They are geometric test patterns,
              not Khmer artwork.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="features-title">
        <div className="container">
          <div className={styles.sectionHeader}>
            <span className={styles.eyebrow}>How it is built</span>
            <h2 id="features-title">Small, predictable and honest about its content</h2>
          </div>
          <ul className={styles.features}>
            {FEATURES.map((feature) => (
              <li key={feature.title} className={`card ${styles.feature}`}>
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="usage-title">
        <div className={`container ${styles.split}`}>
          <div className="stack">
            <span className={styles.eyebrow}>Use it</span>
            <h2 id="usage-title">One call, plain CSS output</h2>
            <p className="muted">
              <code>renderBorder</code> returns a single repeat tile as SVG and the CSS background
              values to repeat it. Set them on any element. Borders are decorative, so hide them
              from assistive technology.
            </p>
            <div className={`card ${styles.demoFrame}`}>
              <BorderStrip render={demo} />
              <div className={styles.demoContent}>
                <strong>Your content</strong>
                <span className="muted">
                  The strip above is the result of the code on this page.
                </span>
              </div>
              <BorderStrip render={demo} />
            </div>
          </div>
          <CodeBlock code={code} title="main.js" label="JavaScript example" />
        </div>
      </section>

      <section className={styles.section} aria-labelledby="status-title">
        <div className={`container ${styles.split}`}>
          <div className="stack">
            <span className={styles.eyebrow}>Project status</span>
            <h2 id="status-title">What exists today</h2>
            <p className="muted">
              This is the first version of the website. It is built on the same library you would
              install.
            </p>
          </div>
          <ul className={styles.statusList}>
            <li>
              <span className="badge badge--success">Ready</span>
              <span>
                Horizontal border engine with CSS and SVG output, validated asset contract.
              </span>
            </li>
            <li>
              <span className="badge badge--success">Ready</span>
              <span>Catalog, playground, SVG and PNG export, and documentation on this site.</span>
            </li>
            <li>
              <span className="badge badge--warning">Not yet</span>
              <span>Reviewed Khmer artwork, Khmer names and cultural notes.</span>
            </li>
            <li>
              <span className="badge badge--warning">Not yet</span>
              <span>A published npm package and a decided code and artwork license.</span>
            </li>
            <li>
              <span className="badge">Later</span>
              <span>Khmer-language interface, contributor accounts and review tools.</span>
            </li>
          </ul>
        </div>
      </section>
    </>
  );
}
