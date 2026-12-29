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
          <strong>Straight edges and circles.</strong> Rectangles (square corners), circles,
          polygons and paths with straight segments. Curves and shapes with holes are not supported
          yet: draw curves with straight segments and split a shape with a hole into pieces.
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
        </a>
        . Plain test shapes, not Khmer artwork.
      </p>
    </section>
  );
}
