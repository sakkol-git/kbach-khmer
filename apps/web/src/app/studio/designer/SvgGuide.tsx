import { CARD, cx } from "../../../components/ui";

/** Short export guide shown beside the importer. The full guide is document 14. */
export function SvgGuide() {
  return (
    <section id="svg-guide" className={cx(CARD, "grid scroll-mt-24 gap-3 p-4 text-small sm:p-5")}>
      <h2 className="text-subheading">Preparing the SVG</h2>
      <ul className="m-0 grid gap-2 pl-5">
        <li>
          <strong>Artboard = drawing area.</strong> Icons: a square artboard, for example 24 × 24.
          Borders: exactly one repeat unit; keep any space at the edges, it sets the gap between
          repeats.
        </li>
        <li>
          <strong>Filled shapes in one color.</strong> Outline strokes and convert text to outlines
          before exporting. No gradients, transparency, masks, clipping or effects.
        </li>
        <li>
          <strong>Curves, holes and rounded corners.</strong> Curves are kept exactly as you drew
          them, and holes stay open. Arcs, ellipses and rounded corners become very close curves; a
          note tells you when. Outlines must not cross themselves or each other: unite or subtract
          them first.
        </li>
        <li>
          <strong>Export settings.</strong> Illustrator: File › Export › Export As › SVG, Styling:
          Presentation Attributes, Object IDs: Minimal, Responsive on. Inkscape: Save As › Plain
          SVG. Figma: Export › SVG (outline text).
        </li>
      </ul>
      <p className="m-0">
        Working samples:{" "}
        <a href="/samples/sample-icon.svg" download>
          sample icon
        </a>{" "}
        ·{" "}
        <a href="/samples/sample-border.svg" download>
          sample border
        </a>{" "}
        ·{" "}
        <a href="/samples/sample-curves.svg" download>
          sample with curves
        </a>
        . Plain test shapes, not Khmer artwork.
      </p>
    </section>
  );
}
