import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "../../../components/CodeBlock";
import { LiveExample } from "../../../components/LiveExample";
import { liveSamples } from "../../../lib/study-entries";
import { DocsPage, Section } from "../parts";

export const metadata: Metadata = {
  title: "Icons",
  description: "Color, size and place an icon.",
};

const BUTTON = `<!-- Beside text: the text gives the meaning, so the icon stays hidden. -->
<a href="/guide"><span class="icon"></span> Read the guide</a>

<!-- Alone: use a functional icon. The button carries the name. -->
<button type="button" aria-label="Read"><span class="icon"></span></button>`;

export default function DocsIcons() {
  return (
    <DocsPage
      title="Icons"
      lead="An icon is one square drawing in one color, returned as SVG you can place anywhere."
    >
      <Section id="size" title="Color and size">
        <p>
          <code>size</code> is the width and height in pixels. Look at an icon at 16 px before you
          use it there: thin lines blur first. Try <code>hangsa</code>.
        </p>
        <LiveExample
          title="icon.js"
          samples={liveSamples("lotus-bud", "hangsa", "bodhi-leaf")}
          assign="icon"
          code={`renderIcon(lotusBud, {\n  color: "#326453",\n  size: 96,\n})`}
          after={`document.querySelector(".icon").innerHTML = icon.svg;`}
        />
      </Section>

      <Section id="place" title="Place it on a page">
        <p>
          The SVG is marked <code>aria-hidden=&quot;true&quot;</code>, so the text or the control
          around it must say what it means.
        </p>
        <CodeBlock code={BUTTON} title="index.html" label="icon placement code" />
        <p>
          Some icons are decoration only, including every ornament study in the package. Their page
          says so, and they should never stand alone in a button. See{" "}
          <Link href="/docs/accessibility#icons">accessibility</Link>.
        </p>
      </Section>
    </DocsPage>
  );
}
