import { Label } from "../components/LanguagePreview";
import Link from "next/link";
import { AssetCard } from "../components/AssetCard";
import { CodeBlock } from "../components/CodeBlock";
import { HeroDemo } from "../components/HeroDemo";
import { buttonClass } from "../components/ui";
import { BORDERS, CATALOG } from "../lib/catalog";
import { javascriptSnippet } from "../lib/snippets";

export default function HomePage() {
  const [first] = BORDERS;
  if (!first) throw new Error("Missing demo border");
  const code = javascriptSnippet(first, { color: first.asset.color.default, motifSize: 32 });
  return (
    <>
      <section className="hero container-page" aria-labelledby="hero-title">
        <div>
          <p className="section-kicker">Kbach Khmer &nbsp; / &nbsp; Early preview</p>
          <h1 id="hero-title" className="display-type">
            Khmer design
            <br />
            <em>for the web.</em>
          </h1>
          <p className="hero-copy">
            Explore icons and borders, try a color, then download artwork or copy code for your next
            interface.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/catalog" className={buttonClass("primary", "md", "min-h-12! px-5!")}>
              <Label id="Explore assets" /> <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/docs#quick-start"
              className={buttonClass("ghost", "md", "min-h-12! px-2!")}
            >
              <Label id="Developer docs" />
            </Link>
          </div>
          <p className="mt-4 text-sm text-fg-muted">
            Geometric samples only. Khmer artwork awaits cultural review.
          </p>
        </div>
        <HeroDemo entry={first} />
      </section>
      <section
        className="border-y border-border-subtle bg-surface py-10 sm:py-14"
        aria-labelledby="sample-title"
      >
        <div className="container-page">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h2 id="sample-title" className="display-type text-4xl">
              <Label id="Try a sample" />
            </h2>
            <nav aria-label="Browse by category" className="flex gap-2">
              <Link href="/catalog?category=border" className={buttonClass("secondary")}>
                <Label id="Borders" /> ↗
              </Link>
              <Link href="/catalog?category=icon" className={buttonClass("secondary")}>
                <Label id="Icons" /> ↗
              </Link>
            </nav>
          </div>
          <ul className="asset-grid">
            {CATALOG.map((entry) => (
              <AssetCard entry={entry} key={entry.id} heading="h3" />
            ))}
          </ul>
        </div>
      </section>
      <section className="container-page grid items-center gap-8 py-12 lg:grid-cols-2 lg:gap-16 lg:py-20">
        <div className="grid justify-items-start gap-4">
          <p className="section-kicker">For developers</p>
          <h2 className="display-type text-4xl">One library, any framework</h2>
          <p className="text-fg-muted">
            Kbach Khmer renders SVG and CSS with plain JavaScript. Try the local package in vanilla
            JavaScript, React or Vue.
          </p>
          <Link href="/docs#install" className={buttonClass("secondary")}>
            Installation guide →
          </Link>
        </div>
        <CodeBlock code={code} title="main.js" label="JavaScript example" />
      </section>
      <section className="container-page border-t border-border-subtle py-10">
        <h2 className="mb-3">About the collection</h2>
        <p className="max-w-2xl text-fg-muted">
          Each submission records the artist, source and reuse terms. Cultural verification is a
          separate step after technical review.{" "}
          <Link href="/studio">Explore the local contributor studio →</Link>
        </p>
      </section>
    </>
  );
}
