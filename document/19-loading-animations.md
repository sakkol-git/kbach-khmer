# KhmerCanvas — Loading animations

**Status** — Built on 2026-12-30 in the package and the documentation. Not in the catalog or Studio yet. No Khmer artist or specialist has reviewed the drawings or the movements.

## Decision

The package has a third kind of asset, `loader`, with its own schema version 1. The border and icon contracts do not change.

| Choice | Reason |
| --- | --- |
| A loader is a list of parts, and each part has motions from a fixed list of seven | A definition stays plain data that can be checked. It can never carry CSS or markup from someone else |
| The movement is CSS inside the SVG, with no script and no `id` | One file moves the same way inline, in an `<img>` and as a CSS background |
| The rules have fixed names, and the numbers are on each part | Many loaders can share a page without changing each other |
| With `prefers-reduced-motion`, the parts rest and the drawing slowly fades | The drawing at rest must therefore be complete |
| A definition that flashes more than three times a second is refused | WCAG 2.3.1 |
| Parts marked `step` fill up in order when `value` is given | One drawing serves as an endless loader and as a progress bar |

## The ten loaders

Petal ring, lotus bloom, ceiling rosette, krama weave, cart wheel, candle flame, lotus buds, racing boat, naga and running vine. The petal ring, lotus bloom, krama weave, lotus buds and naga can also show progress. Sources, open questions and the studies they come from are in `artwork/loaders/records.json`.

## Questions for a specialist

- Is a naga that fills up as progress respectful?
- Could the turning cart wheel be read as a Buddhist symbol?
- Is a candle suitable for everyday interfaces, given its place in ceremonies?
- Is a turning ceiling flower suitable?
- What are good Khmer names for these animations? None was found.

## Not done

- The API, the database, Studio and the catalog know borders and icons only. A designer cannot submit a loader yet.
- Loaders are not in version 0.2.0 on npm. They need a new release.
