import type { Metadata } from "next";
import Link from "next/link";
import { DocsPage, Section } from "../parts";

export const metadata: Metadata = {
  title: "Accessibility",
  description: "Use borders and icons so that everyone can use the page.",
};

export default function DocsAccessibility() {
  return (
    <DocsPage
      title="Accessibility"
      lead="Ornament adds character. It should never be the only way to understand a page."
    >
      <Section id="borders" title="Borders">
        <ul>
          <li>
            Borders are decorative. Hide the element with <code>aria-hidden=&quot;true&quot;</code>{" "}
            and never put meaning only in the ornament.
          </li>
          <li>
            Keep enough contrast for the ornament color against its background when it marks a
            boundary, and keep text off the ornament.
          </li>
          <li>
            The output is a static image with no motion, so it is safe for people who prefer reduced
            motion.
          </li>
          <li>
            Do not rely on the ornament alone to separate sections. Keep spacing or a plain rule as
            well, so the layout still works if images are turned off.
          </li>
        </ul>
      </Section>

      <Section id="icons" title="Icons">
        <ul>
          <li>Beside visible text, leave the icon hidden. The text already says it.</li>
          <li>
            Alone in a button or link, give the control a name with <code>aria-label</code>.
          </li>
          <li>Make the control at least 44 px wide and tall, even when the icon is 16 px.</li>
          <li>
            Use only a functional icon to stand for an action. See{" "}
            <Link href="/docs/icons#place">how to place one</Link>.
          </li>
        </ul>
      </Section>
    </DocsPage>
  );
}
