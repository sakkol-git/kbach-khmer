import type { Metadata } from "next";
import { CodeBlock } from "../../../components/CodeBlock";
import { CANVAS, cx } from "../../../components/ui";
import { DocsPage, Section } from "../parts";

export const metadata: Metadata = {
  title: "Khmer text",
  description: "Set Khmer text beside ornament so that it stays correct and readable.",
};

/** The collection's name. Its spelling awaits the documentation lead's check. */
const SAMPLE = "ក្បាច់ខ្មែរ";

const MARK = `<html lang="en">
  <h1 lang="km">${SAMPLE}</h1>
  <p>Kbach Khmer</p>
</html>`;

const CSS = `:lang(km) {
  font-family: "Kantumruy Pro", sans-serif;
  line-height: 1.8;
  letter-spacing: 0;
}`;

export default function DocsKhmerText() {
  return (
    <DocsPage
      title="Khmer text"
      lead="Ornament often sits beside Khmer text. A few settings keep that text correct."
    >
      <Section id="mark" title="Mark the language">
        <p>
          Add <code>lang=&quot;km&quot;</code> to Khmer text, also inside an English page. Screen
          readers then choose a Khmer voice, and one CSS rule can style all of it.
        </p>
        <CodeBlock code={MARK} title="index.html" label="language markup" />
      </Section>

      <Section id="spacing" title="Never space the letters">
        <p>
          Khmer letters combine into clusters with signs above and below. Letter spacing can pull a
          cluster apart in some browsers, so keep it at 0, also in titles.
        </p>
        <div className={cx(CANVAS, "px-6 py-8 text-center")}>
          <p lang="km" className="khmer-title text-title">
            {SAMPLE}
          </p>
        </div>
        <CodeBlock code={CSS} title="khmer.css" label="Khmer text styles" />
      </Section>

      <Section id="lines" title="Give lines more room">
        <p>
          Signs above and below need taller lines than Latin text. This site uses 1.8 for running
          Khmer text and 1.6 for titles. Check that a border above or below never touches them.
        </p>
      </Section>

      <Section id="breaks" title="Line breaks">
        <p>
          Khmer does not put a space between every word, so the browser decides where a line may
          break. For a title that must break in a certain place, put a zero-width space there (
          <code>&amp;#8203;</code>), and ask a Khmer reader to check it.
        </p>
      </Section>
    </DocsPage>
  );
}
