# KhmerCanvas — Loading animations

**Status** — Built on 2026-12-30 in the package, the documentation, the API, Studio and the catalog. No Khmer artist or specialist has reviewed the drawings or the movements.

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

## One file holds the drawing and its movement

Review and publication are tied to the SHA-256 of one SVG file. The movement is therefore written in that file, so an approval covers it and nobody can change it afterwards without a new revision.

| In the SVG | Meaning |
| --- | --- |
| A top-level `<g>` with an `id` | One part. Every shape must be in a part, and every part needs its own name. A single layer around all groups is looked through |
| `data-motion` on a group | Its motions, as the same JSON list the package uses. A group without it stands still |
| `data-step="true"` on a group | The part is one step of progress |
| `data-duration` on `<svg>` | One cycle in milliseconds. Without it, 2000 |

Browsers and drawing programs ignore these attributes, so the file stays a still drawing everywhere else.

**In Studio**, a designer chooses "Loader" and an SVG whose shapes are in named groups. A file without movement gets a first one, in which the parts light up one after the other. The movement editor then sets each part. "Use this movement" writes the attributes into the SVG and imports that file like any other. The stored file is then the designer's file plus these attributes, not a byte-for-byte copy of the export. Reviewers see the loader moving, at rest, line by line and at 24, 48 and 80 px high.

**When a loader is published**, the API sets the rest of its definition: 64 px high by default (at least 64 and at most 480 px wide), from a quarter of that width up to 1024 px, and a cycle from half to three times the designer's length.

**In the catalog**, loaders have their own tab. They move on the wall, and "Movement: Still" stops all of them (WCAG 2.2.2). The page of a loader sets color, width, speed and progress. Its SVG download moves; its PNG and share image stand still.

## Going live

- Deploy the website before the first loader is published. A website from before this change refuses the unknown kind, and its whole catalog list then fails.
- Migration V8 only adds the new type to one database rule. Existing icons and borders do not change.
- `pnpm submit:studies --loaders` sends the ten loaders through Studio with simulated reviews. Use it only against a test or demo server.

## The ten loaders

Petal ring, lotus bloom, ceiling rosette, krama weave, cart wheel, candle flame, lotus buds, racing boat, naga and running vine. The petal ring, lotus bloom, krama weave, lotus buds and naga can also show progress. Sources, open questions and the studies they come from are in `artwork/loaders/records.json`.

## Questions for a specialist

- Is a naga that fills up as progress respectful?
- Could the turning cart wheel be read as a Buddhist symbol?
- Is a candle suitable for everyday interfaces, given its place in ceremonies?
- Is a turning ceiling flower suitable?
- What are good Khmer names for these animations? None was found.

## Not done

- Repeating patterns are still not accepted by the API and Studio.
- A part with several motions keeps them, but the movement editor changes one motion per part.
- Loaders are not in version 0.2.0 on npm. They need a new release.
