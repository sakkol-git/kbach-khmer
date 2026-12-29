import Link from "next/link";
import { CatalogList } from "../components/CatalogList";
import { CodeBlock } from "../components/CodeBlock";
import { HeroDemo } from "../components/HeroDemo";
import { Label } from "../components/LanguagePreview";
import { buttonClass } from "../components/ui";
import { BORDERS, CATALOG } from "../lib/catalog";
import { javascriptSnippet } from "../lib/snippets";

export default function HomePage() {
  const [first] = BORDERS;
  if (!first) throw new Error("Missing demo border");
  const code = javascriptSnippet(first, { color: first.asset.color.default, motifSize: 32 });
  return (
    <div className="gallery">
      <section aria-labelledby="hero-title">
        <div className="container-page grid gap-x-16 gap-y-6 pt-12 pb-10 sm:pt-20 sm:pb-14 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-end">
          <h1 id="hero-title" className="home-title">
            Khmer design
            <br />
            for the web
          </h1>
          <div className="grid gap-5">
            <p className="max-w-[44ch] text-lg text-fg-muted">
              Explore icons and borders, try a color, then download artwork or copy code for your
              next interface.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/catalog" className={buttonClass("primary", "lg")}>
                <Label id="Explore assets" />
              </Link>
              <Link href="/docs#quick-start" className={buttonClass("secondary", "lg")}>
                <Label id="Developer docs" />
              </Link>
            </div>
          </div>
        </div>
        <HeroDemo entry={first} />
      </section>

      <section aria-labelledby="sample-title">
        <div className="container-page flex flex-wrap items-end justify-between gap-x-8 gap-y-4 pt-16 pb-8 lg:pt-24 lg:pb-10">
          <div className="grid gap-2">
            <h2 id="sample-title" className="section-title">
              <Label id="Try a sample" />
            </h2>
            <p className="text-fg-muted">
              Early preview with geometric samples only. Khmer artwork awaits cultural review.
            </p>
          </div>
          <nav aria-label="Browse by category" className="flex gap-2">
            <Link href="/catalog?category=border" className={buttonClass("secondary", "lg")}>
              <Label id="Borders" />
            </Link>
            <Link href="/catalog?category=icon" className={buttonClass("secondary", "lg")}>
              <Label id="Icons" />
            </Link>
          </nav>
        </div>
        <CatalogList entries={CATALOG} search="" />
      </section>

      <section
        className="border-t border-border-subtle bg-surface"
        aria-labelledby="developers-title"
      >
        <div className="container-page grid gap-8 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div className="grid content-start justify-items-start gap-5">
            <h2 id="developers-title" className="section-title">
              One library, any framework
            </h2>
            <p className="max-w-[48ch] text-lg text-fg-muted">
              Kbach Khmer renders SVG and CSS with plain JavaScript. Try the local package in
              vanilla JavaScript, React or Vue.
            </p>
            <Link href="/docs#install" className={buttonClass("secondary", "lg")}>
              Installation guide
            </Link>
          </div>
          <CodeBlock code={code} title="main.js" label="JavaScript example" />
        </div>
      </section>

      <section className="border-t border-border-subtle" aria-labelledby="collection-title">
        <div className="container-page grid gap-x-16 gap-y-5 py-16 lg:grid-cols-2 lg:py-24">
          <h2 id="collection-title" className="section-title">
            About the collection
          </h2>
          <div className="grid justify-items-start gap-5">
            <p className="max-w-[56ch] text-lg text-fg-muted">
              Each submission records the artist, source and reuse terms. Cultural verification is a
              separate step after technical review.
            </p>
            <Link href="/studio">Explore the local contributor studio</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
