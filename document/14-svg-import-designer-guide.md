# 14. Importing SVG artwork: designer guide

Status: second version of the importer (curves, holes and rounded corners), used in the studio at `/studio/designer/new`. Files and drafts that worked with the first version give the same result.

This guide is for designers who submit an icon, a horizontal border, a repeating pattern or a loader. You export an SVG from your drawing program and choose it in the studio; the site converts it into the library's shapes and shows a preview drawn from those shapes. You never edit code or JSON.

Converting a file only checks its geometry. It says nothing about whether the artwork is Khmer, whether names or meanings are correct, or whether it may be reused. Those come from the details you enter and from review.

## Steps

1. **Choose the asset type.** An icon is a single square drawing, while a border file contains one horizontal repeat unit. A pattern file contains one repeat unit that fills an area; see [Patterns](#patterns). A loader is a drawing whose parts move; see [Loaders](#loaders).
2. **Choose or drop the SVG file** (up to 256 KB). The result card shows the file name, the viewBox found, the foreground color and the shape counts, or a list of problems.
3. **Check the preview.** Icons: enlarged, then at 16, 24, 32 and 48 px. Borders: one tile with dashed edges, four tiles side by side with marks at each seam, and the border at actual size. Patterns: one tile with dashed edges, two rows of three tiles joined together, and the pattern at actual size. Loaders: moving, at rest, half way through their progress, and at 24, 48 and 80 px high.
4. **Fill in the details:** working name, creator, source, reuse terms, where the creator's permission can be checked, and purpose for icons. The Khmer name and cultural claims are optional. Add one claim for each statement about a name, meaning or use, with its source and where it applies. Enter only what a source, a Khmer speaker or an expert has given you, and add nothing rather than guess. Accepted claims are shown publicly.
5. **Save draft** whenever you like; incomplete drafts are fine. **Submit** when everything is filled in; the revision then becomes read-only.

If a file fails, nothing changes: the details you typed and the previous artwork stay as they were. Correct the file and choose it again. Choosing a new file after a review starts that review over for the new artwork.

The original file is kept with the submission as evidence, with its name and SHA-256 checksum. Reviewers can download it but it is never displayed as a web page.

## A working sample

This icon converts as shown (1 circle, 1 polygon, 3 rectangles, color `#8b5e34`). It is plain test geometry, not Khmer artwork. A copy is linked from the studio as "sample icon", next to a sample border, a sample pattern and a sample with curves and a hole.

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
  <title>Gate with lamp (test drawing)</title>
  <g fill="#8B5E34">
    <rect x="4" y="11" width="3" height="9"/>
    <rect x="17" y="11" width="3" height="9"/>
    <polygon points="12,3 21,10 3,10"/>
    <circle cx="12" cy="15" r="2"/>
  </g>
  <rect x="2" y="20" width="20" height="2" fill="#8b5e34"/>
</svg>
```

## Preparing the drawing

- **Artboard = drawing area.** The SVG `viewBox` is used as is; empty space inside it is kept.
  - Icons: a square artboard, for example 24 × 24 or 48 × 48.
  - Borders: the artboard is exactly one repeat unit. Space at the left and right edges sets the gap between repeats, so keep it if you want it. Nothing may extend past the artboard.
  - Patterns: the artboard is exactly one repeat unit, and copies are placed on all four sides. A shape cut at the right edge must continue at the left edge, and one cut at the bottom must continue at the top.
- **Filled shapes, one solid color.** No strokes, gradients, transparency, masks, clipping or effects.
- **Curves are kept exactly.** Every curve you draw with the pen tool keeps its own points and handles. Nothing is flattened into short straight lines.
- **Holes stay open.** Draw a shape with a hole as one compound path; the page shows through it. A smaller shape inside the hole works too.
- **Arcs, ellipses and rounded corners become curves.** They follow the original to within 0.03 % of the radius, which is far less than one pixel. A grey note tells you when this happened. Plain circles stay circles.
- **Outlines must not cross.** An outline that crosses itself, or parts of one path that cross each other and leave an opening, cannot be stored exactly. Unite or subtract them first.
- **Curves count, not handles.** A handle may lie outside the artboard as long as the curve itself stays inside.
- **Not supported:** text, symbols and clones, embedded images.

### Borders with curves

A curve may run across the edge of the repeat unit into the next one. For a smooth join, let it reach the left and right edges at the same height, with handles that point in the same direction.

### Patterns

- **A pattern fills an area; a border runs along a line.** Choose the type by how the drawing repeats, not by the ornament. The same flower can be used in both.
- **Turn on your drawing program's pattern preview** while you draw, and look at the seams on all four sides (Illustrator: *Object → Pattern → Make*; Inkscape: *Edit → Clone → Create Tiled Clones*).
- **Export the unit, not the filled area.** SVG `<pattern>` elements are refused.

### Loaders

- **Put the shapes that move together in one group** and give every group its own name. In Illustrator and Inkscape use layers; in Figma use groups and turn on "Include id attribute" for the export. Shapes that stand still need a group too.
- **Draw the loader complete**, as it looks at rest. People who asked for less motion see it like that.
- Any proportion works. The artboard may be a square, a band or a column.
- **Choose the movement after the import.** A file without movement starts with parts that light up one after the other. For each part you can choose another movement and its numbers, and mark it as a step of progress. "Use this movement" saves your choice inside the SVG file.
- For "Runs along without end", draw one repeat from the left edge. The site repeats it over the whole width.
- A light may flash at most three times a second. The site refuses faster settings.

### Seeing how it is drawn

On an asset's public page, the **Drawing** switch shows the outline, the points, the curve handles, the center lines and, for a border or a pattern, the repeat edges. They are read from your file. This is a technical view; it does not claim to show a traditional way of drawing.

### Keep it light

At most 256 shapes, and 4096 lines and curves together. Fewer points also give smoother curves and smaller downloads. If a very detailed border is exported small and wide, the site stops at 5 MB and asks for a larger motif size or a narrower border.

## Export settings

| Program | Steps |
| --- | --- |
| Adobe Illustrator | Object › Path › Outline Stroke on stroked shapes; Type › Create Outlines on text; Pathfinder › Unite on overlapping parts. Then File › Export › Export As › SVG with Styling: Presentation Attributes, Font: Convert to Outlines, Object IDs: Minimal, Decimal: 2 or more. |
| Inkscape | Path › Stroke to Path and Path › Object to Path. Edit › Clone › Unlink Clone. Then File › Save As › **Plain SVG**. Editor data (sodipodi, inkscape) is ignored either way. |
| Figma | Outline stroke and Flatten where needed, then Export › SVG with "Include id attribute" off and "Outline text" on. |

Use px or unitless numbers. Hidden layers should be deleted rather than hidden.

## Common corrections

Each problem in the result card names the element (with its `id` when it has one), often the attribute and line, and a fix. The most frequent ones:

| Message says | What to do |
| --- | --- |
| The outline crosses itself | Unite the shape with itself (Illustrator: Pathfinder › Unite; Inkscape: Path › Union), or redraw it as separate shapes. |
| Parts of this path cross each other and leave an opening | Unite the parts, or cut the opening out (Illustrator: Pathfinder › Unite or Minus Front; Inkscape: Path › Union or Difference). |
| A shape has too many parts or points | Simplify it (Illustrator: Object › Path › Simplify; Inkscape: Path › Simplify), or split it into several shapes. |
| The drawing uses 2 colors | Give every shape the same fill. If the colors carry meaning, submit each color layer as its own asset. |
| The shape has a stroke | Outline the stroke into a filled shape and remove the stroke. |
| Text is not supported | Convert text to outlines. |
| No viewBox / the icon is not square | Export again from a drawing program, which writes the viewBox from the artboard; use a square artboard for icons. |
| Shape extends outside the drawing area | Move it inside the artboard, or enlarge the artboard (for a border, by the same amount on both sides if the spacing should stay even). |
| Opacity is below 100 % | Set layer and object opacity to 100 %. |
| `<use>`, symbol, gradient, clip path, mask, filter | Expand, release or remove it before exporting (the message names the menu command). |
| Script, event handler, link, embedded HTML or image | Export again as a plain SVG from a drawing program; these never belong in artwork. |
| DOCTYPE or malformed XML | Export again; do not edit the file by hand. |

A note (shown in grey) is not a problem: for example, an arc or rounded corner that was stored as curves, an invisible shape or part that was skipped, editor data that was ignored, or an open path that was closed the way SVG fills it.

Developer details: `packages/svg-import/README.md`. API handoff: [document 13](13-icon-workflow-ui-and-api-handoff.md).
